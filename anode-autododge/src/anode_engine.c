// anode_engine.c
// Moteur autonome : alloue les tampons attendus par le noyau Anode, appelle
// kfn_044 (construction des tables de menaces) puis kfn_042 (choix de la route).
// Ne modifie pas le noyau (anode_autododge_kernel.c compile a cote).
#include "anode_engine.h"
#include "anode_kernel_api.h"

#include <math.h>
#include <stdlib.h>
#include <string.h>

#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif

#define NO_HIT_VALUE 1.0e9
#define BASE_ROUTE_SLOT 128
#define ROUTE_SLOTS 384
#define CTX_SIZE 0x120
#define SCRATCH_SIZE 0x101000
#define WORK_BUF_SIZE 880000
#define OUT_BUF_SIZE 0x200 // kfn_038 ecrit jusqu'a 0x70 + 288 = 0x1F0 (route complete)
#define DIR_TABLE_SIZE 576 + 8 * 2 * 8

struct anode_engine
{
    uint8_t *ctx;          // structure attendue par kfn_042/056/057/058
    ak_tile_map map;       // carte
    uint8_t *tile_flags;   // copies internes
    uint16_t *subtile_masks;
    double *threat_inputs; // 64 * 14 doubles
    double *area_inputs;   // 32 * 9 doubles
    uint8_t *work_buf;     // tables de menaces (kfn_044)
    uint8_t *threat_ctx;   // structure attendue par kfn_044
    uint8_t *eval_ctx;     // structure attendue par kfn_036
    double *traj_x;
    double *traj_y;
    uint8_t *scratch;
    uint8_t *routes; // 384 routes de 288 octets
    uint8_t *dir_table;
    uint8_t *cand_rows;     // 32 lignes de 64 octets
    double *cand_indices;   // 32 doubles
    uint8_t out_buf[OUT_BUF_SIZE];
    int has_result;
    int horizon;
    double own_x, own_y, own_radius, own_speed;
};

static void put_u64(void *base, size_t off, uint64_t v)
{
    memcpy((uint8_t *)base + off, &v, sizeof(v));
}

static void put_ptr(void *base, size_t off, const void *p)
{
    uint64_t v = (uint64_t)(uintptr_t)p;
    memcpy((uint8_t *)base + off, &v, sizeof(v));
}

static void put_double(void *base, size_t off, double v)
{
    memcpy((uint8_t *)base + off, &v, sizeof(v));
}

static void put_i32(void *base, size_t off, int32_t v)
{
    memcpy((uint8_t *)base + off, &v, sizeof(v));
}

static double get_double(const void *base, size_t off)
{
    double v;
    memcpy(&v, (const uint8_t *)base + off, sizeof(v));
    return v;
}

static int32_t get_i32(const void *base, size_t off)
{
    int32_t v;
    memcpy(&v, (const uint8_t *)base + off, sizeof(v));
    return v;
}

anode_engine *anode_engine_create(void)
{
    anode_engine *e = (anode_engine *)calloc(1, sizeof(anode_engine));
    if (!e)
        return NULL;

    e->ctx = (uint8_t *)calloc(1, CTX_SIZE);
    e->threat_inputs = (double *)calloc(ANODE_MAX_THREATS, 14 * sizeof(double));
    e->area_inputs = (double *)calloc(ANODE_MAX_AREAS, 9 * sizeof(double));
    e->work_buf = (uint8_t *)calloc(1, WORK_BUF_SIZE);
    e->threat_ctx = (uint8_t *)calloc(1, 0x60);
    e->eval_ctx = (uint8_t *)calloc(1, 0x60);
    e->traj_x = (double *)calloc(ANODE_MAX_HORIZON + 2, sizeof(double));
    e->traj_y = (double *)calloc(ANODE_MAX_HORIZON + 2, sizeof(double));
    e->scratch = (uint8_t *)calloc(1, SCRATCH_SIZE);
    e->routes = (uint8_t *)calloc(1, ROUTE_SLOTS * AK_ROUTE_STRIDE_BYTES);
    e->dir_table = (uint8_t *)calloc(1, DIR_TABLE_SIZE);
    e->cand_rows = (uint8_t *)calloc(ANODE_MAX_CANDIDATES, AK_SCORE_ROW_BYTES);
    e->cand_indices = (double *)calloc(ANODE_MAX_CANDIDATES, sizeof(double));

    if (!e->ctx || !e->threat_inputs || !e->area_inputs || !e->work_buf || !e->threat_ctx || !e->eval_ctx ||
        !e->traj_x || !e->traj_y || !e->scratch || !e->routes || !e->dir_table || !e->cand_rows ||
        !e->cand_indices)
    {
        anode_engine_destroy(e);
        return NULL;
    }

    // Valeurs fixes du contexte
    put_double(e->ctx, 0x00, NO_HIT_VALUE); // valeur "pas de touche"
    put_double(e->ctx, 0x50, NAN);          // bornes desactivees par defaut
    put_double(e->ctx, 0x58, NAN);
    put_double(e->ctx, 0x60, NAN);
    put_double(e->ctx, 0x68, NAN);
    put_ptr(e->ctx, 0x98, &e->map);
    put_ptr(e->ctx, 0xA0, e->eval_ctx);
    put_ptr(e->ctx, 0xA8, e->traj_x);
    put_ptr(e->ctx, 0xB0, e->traj_y);
    put_ptr(e->ctx, 0xB8, e->scratch);
    put_ptr(e->ctx, 0xC0, e->routes);

    // 8 directions du cone de fuite (table de directions attendue a +576)
    double *dirs = (double *)(e->dir_table + 576);
    for (int d = 0; d < 8; ++d)
    {
        double a = (double)d * (M_PI / 4.0);
        dirs[d * 2] = cos(a);
        dirs[d * 2 + 1] = sin(a);
    }

    e->map.check_tiles = 0;
    e->map.check_subtiles = 0;
    e->map.out_of_bounds = 0;
    return e;
}

void anode_engine_destroy(anode_engine *e)
{
    if (!e)
        return;
    free(e->ctx);
    free(e->tile_flags);
    free(e->subtile_masks);
    free(e->threat_inputs);
    free(e->area_inputs);
    free(e->work_buf);
    free(e->threat_ctx);
    free(e->eval_ctx);
    free(e->traj_x);
    free(e->traj_y);
    free(e->scratch);
    free(e->routes);
    free(e->dir_table);
    free(e->cand_rows);
    free(e->cand_indices);
    free(e);
}

int anode_engine_set_map(anode_engine *e, int32_t tiles_x, int32_t tiles_y, int32_t origin_x, int32_t origin_y,
                         int32_t stride_x, int32_t stride_y, const uint8_t *tile_flags,
                         const uint16_t *subtile_masks, int32_t check_tiles, int32_t check_subtiles)
{
    if (!e || tiles_x <= 0 || tiles_y <= 0 || stride_x <= 0 || stride_y <= 0)
        return ANODE_ERR_ARG;
    if (!tile_flags || !subtile_masks)
        return ANODE_ERR_ARG;

    uint8_t *new_flags = (uint8_t *)calloc((size_t)tiles_x * (size_t)tiles_y, 1);
    uint16_t *new_masks = (uint16_t *)calloc((size_t)stride_x * (size_t)stride_y, sizeof(uint16_t));
    if (!new_flags || !new_masks)
    {
        free(new_flags);
        free(new_masks);
        return ANODE_ERR_NOMEM;
    }
    memcpy(new_flags, tile_flags, (size_t)tiles_x * (size_t)tiles_y);
    memcpy(new_masks, subtile_masks, (size_t)stride_x * (size_t)stride_y * sizeof(uint16_t));

    free(e->tile_flags);
    free(e->subtile_masks);
    e->tile_flags = new_flags;
    e->subtile_masks = new_masks;

    e->map.tiles_x = tiles_x;
    e->map.tiles_y = tiles_y;
    e->map.origin_x = origin_x;
    e->map.origin_y = origin_y;
    e->map.stride_x = stride_x;
    e->map.stride_y = stride_y;
    e->map.tile_count = tiles_x * tiles_y;
    e->map.check_tiles = check_tiles ? 1 : 0;
    e->map.check_subtiles = check_subtiles ? 1 : 0;
    e->map.out_of_bounds = 0;
    e->map.tile_flags = e->tile_flags;
    e->map.subtile_masks = e->subtile_masks;
    return ANODE_OK;
}

void anode_engine_set_own(anode_engine *e, double x, double y, double speed, double radius)
{
    if (!e)
        return;
    e->own_x = x;
    e->own_y = y;
    e->own_speed = speed;
    e->own_radius = radius;
    put_double(e->ctx, 0x18, x);
    put_double(e->ctx, 0x20, y);
    put_double(e->ctx, 0x28, speed);
}

void anode_engine_set_bounds(anode_engine *e, int32_t enabled, double min_x, double min_y, double max_x,
                             double max_y)
{
    if (!e)
        return;
    put_i32(e->ctx, 0x48, enabled ? 1 : 0);
    if (enabled)
    {
        put_double(e->ctx, 0x50, min_x);
        put_double(e->ctx, 0x58, min_y);
        put_double(e->ctx, 0x60, max_x);
        put_double(e->ctx, 0x68, max_y);
    }
    else
    {
        put_double(e->ctx, 0x50, NAN);
        put_double(e->ctx, 0x58, NAN);
        put_double(e->ctx, 0x60, NAN);
        put_double(e->ctx, 0x68, NAN);
    }
}

int anode_engine_set_threats(anode_engine *e, const double *inputs, int32_t count, const double *areas,
                             int32_t area_count, int32_t horizon_ticks)
{
    if (!e || count < 0 || count > ANODE_MAX_THREATS || area_count < 0 || area_count > ANODE_MAX_AREAS ||
        horizon_ticks < 0 || horizon_ticks > ANODE_MAX_HORIZON)
        return ANODE_ERR_ARG;
    if (count > 0 && !inputs)
        return ANODE_ERR_ARG;
    if (area_count > 0 && !areas)
        return ANODE_ERR_ARG;

    memset(e->threat_inputs, 0, (size_t)ANODE_MAX_THREATS * 14 * sizeof(double));
    memset(e->area_inputs, 0, (size_t)ANODE_MAX_AREAS * 9 * sizeof(double));
    if (count > 0)
        memcpy(e->threat_inputs, inputs, (size_t)count * 14 * sizeof(double));
    if (area_count > 0)
        memcpy(e->area_inputs, areas, (size_t)area_count * 9 * sizeof(double));

    memset(e->work_buf, 0, WORK_BUF_SIZE);
    memset(e->threat_ctx, 0, 0x60);
    memset(e->eval_ctx, 0, 0x60);

    kfn_044((int64_t)(intptr_t)e->threat_ctx, (int64_t)(intptr_t)e->threat_inputs, count,
            (const uint8_t *)e->area_inputs, area_count, horizon_ticks, (double *)e->work_buf, 1,
            e->own_radius);

    // kfn_044 ne remplit pas le sinus d'angle de virage (champ 7 de l'en-tete).
    // On le deduit du cosinus (champ 6) quand un virage est demande.
    for (int32_t i = 0; i < count; ++i)
    {
        double *hdr = (double *)(e->work_buf + (size_t)i * AK_THREAT_HEADER_BYTES);
        if (hdr[4] > 0.0 && hdr[6] > 0.0 && hdr[6] < 1.0 && hdr[7] == 0.0)
            hdr[7] = sqrt(1.0 - hdr[6] * hdr[6]);
        // Evite une division par zero dans kfn_036 si un virage est demande sans cosinus.
        if (hdr[4] > 0.0 && hdr[6] <= 0.0)
            hdr[6] = 1.0;
    }

    // Structure lue par kfn_036
    put_i32(e->eval_ctx, 0x00, count);
    put_i32(e->eval_ctx, 0x04, area_count);
    put_i32(e->eval_ctx, 0x08, 0);
    put_i32(e->eval_ctx, 0x0C, horizon_ticks);
    put_ptr(e->eval_ctx, 0x28, e->work_buf);
    put_ptr(e->eval_ctx, 0x30, e->work_buf + AK_THREAT_SEGMENTS_OFFSET);
    put_double(e->eval_ctx, 0x40, e->own_radius);
    e->horizon = horizon_ticks;
    e->has_result = 0;
    return ANODE_OK;
}

int anode_engine_plan(anode_engine *e, const uint8_t *routes_blob, int32_t candidate_count, int32_t has_manual)
{
    if (!e || candidate_count < 0 || candidate_count > ANODE_MAX_CANDIDATES)
        return ANODE_ERR_ARG;
    if (candidate_count > 0 && !routes_blob)
        return ANODE_ERR_ARG;

    memset(e->out_buf, 0, OUT_BUF_SIZE);
    e->has_result = 0;

    // Copie les routes candidates dans le vivier, a partir de l'emplacement 128
    // (le noyau ecrit ses nouvelles routes aux emplacements 0..95).
    memset(e->cand_rows, 0, (size_t)ANODE_MAX_CANDIDATES * AK_SCORE_ROW_BYTES);
    for (int32_t i = 0; i < candidate_count; ++i)
    {
        int slot = BASE_ROUTE_SLOT + i;
        memcpy(e->routes + (size_t)slot * AK_ROUTE_STRIDE_BYTES, routes_blob + (size_t)i * AK_ROUTE_STRIDE_BYTES,
               AK_ROUTE_STRIDE_BYTES);
        double ridx = (double)slot;
        memcpy(e->cand_indices + i, &ridx, sizeof(double));
        memcpy(e->cand_rows + (size_t)i * AK_SCORE_ROW_BYTES, &ridx, sizeof(double));
    }

    int32_t eval_counter = 0;
    int64_t rc = kfn_042((int64_t)(intptr_t)e->ctx, (int64_t)(intptr_t)e->cand_rows,
                         (int64_t)(intptr_t)e->cand_indices, candidate_count, has_manual ? 1 : 0,
                         (int64_t)(intptr_t)e->dir_table, &eval_counter, (uint32_t *)e->out_buf);
    if (rc != 0)
        return (rc == 6 || rc == 7) ? ANODE_ERR_LIMIT : rc;

    uint32_t flag = 0;
    memcpy(&flag, e->out_buf, sizeof(flag));
    e->has_result = (flag != 0) ? 1 : 0;
    return ANODE_OK;
}

int anode_engine_has_result(const anode_engine *e)
{
    return e && e->has_result;
}

double anode_engine_result_x(const anode_engine *e)
{
    return e ? get_double(e->out_buf, 0x60) : 0.0;
}

double anode_engine_result_y(const anode_engine *e)
{
    return e ? get_double(e->out_buf, 0x68) : 0.0;
}

double anode_engine_result_hit_tick(const anode_engine *e)
{
    return e ? get_double(e->out_buf, 0x20 + 8) : 0.0;
}

int anode_engine_result_mode(const anode_engine *e)
{
    return e ? get_i32(e->out_buf, 0x0C) : 0;
}

int anode_engine_result_route(const anode_engine *e, uint8_t *out288)
{
    if (!e || !out288 || !e->has_result)
        return 0;
    memcpy(out288, e->out_buf + 0x70, AK_ROUTE_STRIDE_BYTES);
    return 1;
}

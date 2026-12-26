// anode_kernel_api.h
// Types et constantes du noyau Anode (copie fidele de anode_autododge_kernel.c).
// Sert au moteur (anode_engine.c) pour appeler les fonctions kfn_* sans modifier
// le fichier d'origine.
#ifndef ANODE_KERNEL_API_H
#define ANODE_KERNEL_API_H

#include <stdbool.h>
#include <stdint.h>

// --- constantes du noyau (identiques au fichier d'origine) ---
#define AK_TILE_SIZE 300.0
#define AK_SUBTILE_SIZE 100.0
#define AK_SUBTILES_PER_TILE 3
#define AK_TILE_BLOCKED_MASK 3
#define AK_ROUTE_STRIDE_BYTES 288
#define AK_SCORE_ROW_BYTES 64
#define AK_THREAT_INPUT_STRIDE 112
#define AK_THREAT_HEADER_BYTES 96
#define AK_THREAT_SEGMENTS_OFFSET 6144
#define AK_THREAT_SEGMENTS_STRIDE 12864
#define AK_AREA_HEADERS_OFFSET 829440
#define AK_AREA_TABLE_OFFSET 830976
#define AK_AREA_HEADER_STRIDE 48
#define AK_AREA_TABLE_STRIDE 1040
#define AK_MAX_ROUTE_SEGMENTS 6
#define AK_MAX_HORIZON_INT 40
#define AK_AREA_INPUT_STRIDE_BYTES 72

typedef struct
{
    int32_t tiles_x;
    int32_t tiles_y;
    int32_t origin_x;
    int32_t origin_y;
    int32_t stride_x;
    int32_t stride_y;
    int32_t tile_count;
    int32_t check_tiles;
    int32_t check_subtiles;
    int32_t out_of_bounds;
    uint8_t *tile_flags;
    uint16_t *subtile_masks;
} ak_tile_map;

// Fonctions exportees par le noyau (definies dans anode_autododge_kernel.c).
int64_t kfn_036(unsigned int *eval_ctx, int64_t routes, int32_t route_idx, unsigned int mode,
                int64_t traj_x_ptr, int64_t traj_y_ptr, int64_t out_row, int64_t unused_a8, double no_hit_val);
int64_t kfn_038(int64_t ctx, int64_t cand_rows, int64_t route_pack, int32_t mode, int32_t base_offset,
                int32_t *eval_counter, int64_t out_buf);
int64_t kfn_042(int64_t ctx, int64_t cand_rows, int64_t cand_indices, int32_t cand_count, int32_t has_manual,
                int64_t dir_table, int32_t *eval_counter, uint32_t *out_buf);
void kfn_043(const void *in, void *out, double t_start, double t_end);
void kfn_044(int64_t threat_ctx, int64_t inputs_ptr, int32_t threat_count, const uint8_t *area_inputs,
             int32_t area_count, int32_t horizon_ticks, double *work_buf, int32_t include_own_radius,
             double own_radius);
int64_t kfn_052(void *map, double x0, double y0, double x1, double y1, double min_x, double min_y,
                double max_x, double max_y);
void kfn_053(void *map, double *io_x, double *io_y, double x, double y, double min_x, double min_y,
             double max_x, double max_y);
int64_t kfn_054(void *map, int32_t x0, int32_t y0, int32_t x1, int32_t y1, int32_t skip_tail);
void kfn_055(uint8_t *rows, int32_t count, double *out_indices, int64_t unused_v0, double no_hit_val);
int64_t kfn_056(int64_t ctx, double *out_x, double *out_y, double x0, double y0, double dir_x, double dir_y,
                double dist);
double kfn_057(int64_t ctx, int64_t route_pack, double *base_route, int32_t route_tag, double time_offset,
               double x0, double y0, double x1, double y1);
void kfn_058(int64_t ctx, double *out_x, double *out_y, double x0, double y0, double dir_x, double dir_y,
             double dist);

#endif // ANODE_KERNEL_API_H

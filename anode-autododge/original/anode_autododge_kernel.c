// anode_autododge_kernel.c
// ANODE SHIT RECOVERED BY @memoryutils
// ZERO UNRECOVERED DEPENDENCIES
#include <math.h>
#include <stdbool.h>
#include <stdint.h>
#include <string.h>
#define TILE_SIZE 300.0
#define SUBTILE_SIZE 100.0
#define SUBTILE_CENTER_OFFSET 50.0
#define SUBTILES_PER_TILE 3
#define TILE_BLOCKED_MASK 3
#define MIN_STEP_DISTANCE 1.0
#define MAX_STEP_DISTANCE 900.0
#define STEP_FALLBACK_SCALE 0.5
#define DEFAULT_HORIZON_TICKS 40.0
#define MAX_SIM_HORIZON_TICKS 200.0
#define MAX_HORIZON_INT 40
#define MAX_ROUTE_SEGMENTS 6
#define MAX_SCRATCH_CANDIDATES 127
#define MAX_BASE_THREATS 10
#define MAX_TWO_SEG_CANDIDATES 96
#define SAFE_CLEARANCE_THRESHOLD 30.0
#define NEG_CLEARANCE_THRESHOLD -30.0
#define AREA_RADIUS_OFFSET 50.0
#define ROUTE_TYPE_ACTIVE 2.0
#define ROUTE_STRIDE_BYTES 288
#define SCORE_ROW_BYTES 64
#define THREAT_INPUT_STRIDE 112
#define THREAT_HEADER_BYTES 96
#define THREAT_SEGMENTS_OFFSET 6144
#define THREAT_SEGMENTS_STRIDE 12864
#define AREA_HEADERS_OFFSET 829440
#define AREA_TABLE_OFFSET 830976
#define AREA_HEADER_STRIDE 48
#define AREA_TABLE_STRIDE 1040
#define BASE_RAY_TICKS 8.0
#define FAN_STEP_INTERVAL 4.0
#define FAN_MAX_OFFSET_TICKS 36.0
#define FAN_DIRECTION_COUNT 8
#define DIR_SCALE_ROUND 1000.0
#define DIR_KEY_OFFSET 1000
#define DIR_KEY_STRIDE 2001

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
} kernel_tile_map;

typedef struct
{
    double x;
    double y;
    double vx;
    double vy;
    double radius;
    double radius_rate;
    double radius_limit;
    double damage;
    double ttl;
    double extra_len;
    double sub_ttl;
    double rem_range;
    int64_t id;
    double extra;
} kernel_projectile;

typedef struct
{
    double x0;
    double y0;
    double x1;
    double y1;
    double r0;
    double r1;
    double mid_x;
    double mid_y;
} threat_segment;

typedef struct
{
    double end_tick;
    double vx;
    double vy;
    double reserve;
    double steer_ticks;
    double id;
    double max_turn_cos;
    double max_turn_sin;
    double mid_x;
    double mid_y;
    double min_r;
    double max_r;
} threat_header;

static bool is_subtile_open(kernel_tile_map *map, int32_t sx, int32_t sy)
{
    if ((sx | sy) < 0)
    {
        return false;
    }
    if (sx >= map->tiles_x * SUBTILES_PER_TILE || sy >= map->tiles_y * SUBTILES_PER_TILE)
    {
        return false;
    }

    int32_t tx = sx / SUBTILES_PER_TILE;
    int32_t ty = sy / SUBTILES_PER_TILE;
    int32_t tile_idx = map->tiles_x * ty + tx;
    if (tile_idx < 0 || tile_idx >= map->tile_count)
    {
        return false;
    }

    int32_t rel_tx = tx - map->origin_x;
    int32_t rel_ty = ty - map->origin_y;
    if (rel_tx < 0 || rel_ty < 0 || rel_tx >= map->stride_x || rel_ty >= map->stride_y)
    {
        map->out_of_bounds = 1;
        return false;
    }

    int32_t local_idx = map->stride_x * rel_ty + rel_tx;
    uint16_t mask = map->subtile_masks[local_idx];
    int32_t sub_x = sx - tx * SUBTILES_PER_TILE;
    int32_t sub_y = sy - ty * SUBTILES_PER_TILE;
    int32_t bit_idx = sub_y * SUBTILES_PER_TILE + sub_x;

    return ((mask >> bit_idx) & 1u) != 0;
}

int64_t kfn_054(kernel_tile_map *map, int32_t x0, int32_t y0, int32_t x1, int32_t y1, int32_t skip_tail)
{
    int32_t dx = x1 - x0;
    int32_t step_x = (dx <= 0) ? -1 : 1;

    int32_t dy = y1 - y0;
    int32_t step_y = (dy <= 0) ? -1 : 1;

    int32_t abs_dx = (dx < 0) ? -dx : dx;
    int32_t abs_dy = (dy < 0) ? -dy : dy;

    int32_t steps_left = abs_dx + abs_dy + 1;
    if (steps_left <= skip_tail)
    {
        return 1;
    }

    int32_t inc_x = abs_dx * 2;
    int32_t dec_y = -(abs_dy * 2);
    int32_t err = abs_dx - abs_dy;

    int32_t cx = x0;
    int32_t cy = y0;

    while (steps_left > skip_tail)
    {
        if (!is_subtile_open(map, cx, cy))
        {
            return 0;
        }

        bool step_along_x = (err >= 1);
        steps_left -= 1;
        err += step_along_x ? dec_y : inc_x;
        cx += step_along_x ? step_x : 0;
        cy += step_along_x ? 0 : step_y;
    }

    return 1;
}

int64_t kfn_052(
    kernel_tile_map *map, double x0, double y0, double x1, double y1, double min_x, double min_y, double max_x,
    double max_y
)
{
    (void)min_x;
    (void)min_y;
    (void)max_x;
    (void)max_y;

    if (!map || !map->check_tiles)
    {
        return 0;
    }

    double seg_min_x = (x0 < x1) ? x0 : x1;
    double seg_max_x = (x0 > x1) ? x0 : x1;
    double seg_min_y = (y0 < y1) ? y0 : y1;
    double seg_max_y = (y0 > y1) ? y0 : y1;

    int32_t tx0 = (int32_t)floor((seg_min_x - 1.0) / TILE_SIZE);
    int32_t tx1 = (int32_t)floor((seg_max_x + 1.0) / TILE_SIZE);
    int32_t ty0 = (int32_t)floor((seg_min_y - 1.0) / TILE_SIZE);
    int32_t ty1 = (int32_t)floor((seg_max_y + 1.0) / TILE_SIZE);

    double dx = x1 - x0;
    double dy = y1 - y0;

    for (int32_t ty = ty0; ty <= ty1; ++ty)
    {
        for (int32_t tx = tx0; tx <= tx1; ++tx)
        {
            bool blocked = false;
            if (tx < 0 || ty < 0 || tx >= map->tiles_x || ty >= map->tiles_y)
            {
                blocked = true;
            }
            else
            {
                int32_t rel_tx = tx - map->origin_x;
                int32_t rel_ty = ty - map->origin_y;
                if (rel_tx < 0 || rel_ty < 0 || rel_tx >= map->stride_x || rel_ty >= map->stride_y)
                {
                    map->out_of_bounds = 1;
                    blocked = true;
                }
                else
                {
                    uint8_t flag = map->tile_flags[map->stride_x * rel_ty + rel_tx];
                    blocked = (flag == TILE_BLOCKED_MASK);
                }
            }

            if (!blocked)
            {
                continue;
            }

            double box_min_x = (double)tx * TILE_SIZE - 1.0;
            double box_max_x = (double)(tx + 1) * TILE_SIZE + 1.0;
            double box_min_y = (double)ty * TILE_SIZE - 1.0;
            double box_max_y = (double)(ty + 1) * TILE_SIZE + 1.0;

            double t_enter = 0.0;
            double t_exit = 1.0;

            if (dx == 0.0)
            {
                if (x0 < box_min_x || x0 > box_max_x)
                {
                    continue;
                }
            }
            else
            {
                double t1 = (box_min_x - x0) / dx;
                double t2 = (box_max_x - x0) / dx;
                if (t1 > t2)
                {
                    double tmp = t1;
                    t1 = t2;
                    t2 = tmp;
                }
                if (t1 > t_enter)
                {
                    t_enter = t1;
                }
                if (t2 < t_exit)
                {
                    t_exit = t2;
                }
            }

            if (dy == 0.0)
            {
                if (y0 < box_min_y || y0 > box_max_y)
                {
                    continue;
                }
            }
            else
            {
                double t1 = (box_min_y - y0) / dy;
                double t2 = (box_max_y - y0) / dy;
                if (t1 > t2)
                {
                    double tmp = t1;
                    t1 = t2;
                    t2 = tmp;
                }
                if (t1 > t_enter)
                {
                    t_enter = t1;
                }
                if (t2 < t_exit)
                {
                    t_exit = t2;
                }
            }

            if (t_enter <= t_exit && t_exit >= 0.0 && t_enter <= 1.0)
            {
                return 0;
            }
        }
    }

    if (!map->check_subtiles)
    {
        return 1;
    }

    int32_t sx1 = (int32_t)(x1 / SUBTILE_SIZE);
    int32_t sy1 = (int32_t)(y1 / SUBTILE_SIZE);
    if (!is_subtile_open(map, sx1, sy1))
    {
        return 0;
    }

    int32_t sx0 = (int32_t)(x0 / SUBTILE_SIZE);
    int32_t sy0 = (int32_t)(y0 / SUBTILE_SIZE);
    if ((sx0 | sy0) < 0)
    {
        return 0;
    }

    if (!kfn_054(map, sx0, sy0, sx1, sy1, 0))
    {
        return 0;
    }

    if (sx0 == sx1 || sy0 == sy1)
    {
        return 1;
    }

    int32_t step_x = (sx0 < sx1) ? 1 : -1;
    int32_t step_y = (sy0 < sy1) ? 1 : -1;

    if (!kfn_054(map, sx0 + step_x, sy0, sx1, sy1 - step_y, 0))
    {
        return 0;
    }

    return kfn_054(map, sx0, sy0 + step_y, sx1 - step_x, sy1, 0);
}

void kfn_053(
    kernel_tile_map *map, double *io_x, double *io_y, double x, double y, double min_x, double min_y, double max_x,
    double max_y
)
{
    int32_t sx = (int32_t)(x / SUBTILE_SIZE);
    int32_t sy = (int32_t)(y / SUBTILE_SIZE);
    double cx = (double)sx * SUBTILE_SIZE + SUBTILE_CENTER_OFFSET;
    double cy = (double)sy * SUBTILE_SIZE + SUBTILE_CENTER_OFFSET;

    if (cx == x && cy == y)
    {
        *io_x = x;
        *io_y = y;
        return;
    }

    double res_x = x;
    double res_y = y;

    if (!is_subtile_open(map, sx - 1, sy) && res_x < cx)
    {
        res_x = cx;
    }
    if (!is_subtile_open(map, sx + 1, sy) && res_x > cx)
    {
        res_x = cx;
    }
    if (!is_subtile_open(map, sx, sy - 1) && res_y < cy)
    {
        res_y = cy;
    }
    if (!is_subtile_open(map, sx, sy + 1) && res_y > cy)
    {
        res_y = cy;
    }

    if (!is_subtile_open(map, sx - 1, sy - 1) && res_x < cx && res_y < cy)
    {
        res_x = cx;
        res_y = cy;
    }
    if (!is_subtile_open(map, sx + 1, sy - 1) && res_x > cx && res_y < cy)
    {
        res_x = cx;
        res_y = cy;
    }
    if (!is_subtile_open(map, sx - 1, sy + 1) && res_x < cx && res_y > cy)
    {
        res_x = cx;
        res_y = cy;
    }
    if (!is_subtile_open(map, sx + 1, sy + 1) && res_x > cx && res_y > cy)
    {
        res_x = cx;
        res_y = cy;
    }

    if (!isnan(min_x) && res_x < min_x)
    {
        res_x = min_x;
    }
    if (!isnan(max_x) && res_x > max_x)
    {
        res_x = max_x;
    }
    if (!isnan(min_y) && res_y < min_y)
    {
        res_y = min_y;
    }
    if (!isnan(max_y) && res_y > max_y)
    {
        res_y = max_y;
    }

    *io_x = res_x;
    *io_y = res_y;
}

void kfn_058(int64_t ctx, double *out_x, double *out_y, double x0, double y0, double dir_x, double dir_y, double dist)
{
    double nx = x0 + dir_x * dist;
    if (!isnan(nx))
    {
        double f = floor(nx);
        nx = (nx - f >= STEP_FALLBACK_SCALE) ? (f + 1.0) : f;
    }
    else
    {
        nx = x0;
    }

    double ny = y0 + dir_y * dist;
    if (!isnan(ny))
    {
        double f = floor(ny);
        ny = (ny - f >= STEP_FALLBACK_SCALE) ? (f + 1.0) : f;
    }
    else
    {
        ny = y0;
    }

    if (*(int32_t *)(ctx + 0x48))
    {
        double min_x = *(double *)(ctx + 0x50);
        double min_y = *(double *)(ctx + 0x58);
        double max_x = *(double *)(ctx + 0x60);
        double max_y = *(double *)(ctx + 0x68);

        if (!isnan(min_x) && (isnan(nx) || min_x > nx))
        {
            nx = min_x;
        }
        if (!isnan(max_x) && (isnan(nx) || nx > max_x))
        {
            nx = max_x;
        }
        if (!isnan(min_y) && (isnan(ny) || min_y > ny))
        {
            ny = min_y;
        }
        if (!isnan(max_y) && (isnan(ny) || ny > max_y))
        {
            ny = max_y;
        }
    }

    *out_x = nx;
    *out_y = ny;
}

int64_t kfn_056(
    int64_t ctx, double *out_x, double *out_y, double x0, double y0, double dir_x, double dir_y, double dist
)
{
    double nx = 0.0;
    double ny = 0.0;
    kfn_058(ctx, &nx, &ny, x0, y0, dir_x, dir_y, dist);

    kernel_tile_map *map = *(kernel_tile_map **)(ctx + 0x98);
    double min_x = *(double *)(ctx + 0x50);
    double min_y = *(double *)(ctx + 0x58);
    double max_x = *(double *)(ctx + 0x60);
    double max_y = *(double *)(ctx + 0x68);

    if (map && map->check_subtiles)
    {
        kfn_053(map, &nx, &ny, nx, ny, min_x, min_y, max_x, max_y);
    }

    double step_len = hypot(nx - x0, ny - y0);
    if (step_len < MIN_STEP_DISTANCE || step_len > MAX_STEP_DISTANCE)
    {
        return 0;
    }

    if (!kfn_052(map, x0, y0, nx, ny, min_x, min_y, max_x, max_y))
    {
        return 0;
    }

    *out_x = nx;
    *out_y = ny;
    return 1;
}

void kfn_043(const kernel_projectile *in, kernel_projectile *out, double t_start, double t_end)
{
    double dt = t_end - t_start;
    double spd = hypot(in->vx, in->vy);

    out->x = in->x + in->vx * t_start;
    out->y = in->y + in->vy * t_start;
    out->vx = in->vx;
    out->vy = in->vy;
    out->extra_len = in->extra_len + dt * spd;

    double dt_r = (in->radius_rate <= 0.0) ? t_start : t_end;
    double r = in->radius + in->radius_rate * dt_r;
    if (in->radius_rate > 0.0 && r > in->radius_limit)
    {
        r = in->radius_limit;
    }
    if (in->radius_rate < 0.0 && r < in->radius_limit)
    {
        r = in->radius_limit;
    }
    out->radius = (r > 0.0) ? r : 0.0;
    out->radius_rate = in->radius_rate;
    out->radius_limit = in->radius_limit;
    out->damage = in->damage;

    if (!isnan(in->ttl))
    {
        out->ttl = ceil(floor(in->ttl) + 1.0 - t_start) - 1.0;
    }
    else
    {
        out->ttl = in->ttl;
    }

    double base_sub_ttl = (in->sub_ttl > 0.0) ? (ceil(in->sub_ttl) - 1.0) : -1.0;
    double sub_ttl = floor(base_sub_ttl - t_end) + 1.0;
    out->sub_ttl = (sub_ttl > 0.0) ? sub_ttl : 0.0;

    double rem_range = in->rem_range - spd * t_start;
    if (spd > 0.0 && !isnan(in->ttl))
    {
        double max_ttl_dist = spd * (floor(in->ttl) + 1.0 - t_start);
        if (max_ttl_dist < rem_range)
        {
            rem_range = max_ttl_dist;
        }
    }
    out->rem_range = rem_range;
    out->id = in->id;
    out->extra = in->extra;
}

double kfn_057(
    int64_t ctx, int64_t route_pack, double *base_route, int32_t route_tag, double time_offset, double x0, double y0,
    double x1, double y1
)
{
    double dx = x1 - x0;
    double dy = y1 - y0;
    double dist = hypot(dx, dy);
    if (dist < MIN_STEP_DISTANCE)
    {
        return 0.0;
    }

    double speed = *(double *)(ctx + 0x28);
    if (speed <= 0.0)
    {
        return 0.0;
    }

    double rem_horizon = DEFAULT_HORIZON_TICKS - time_offset;
    double full_ticks = floor(dist / speed);
    if (full_ticks > rem_horizon)
    {
        full_ticks = rem_horizon;
    }

    double ux = dx / dist;
    double uy = dy / dist;
    double vx = ux * speed;
    double vy = uy * speed;

    uint8_t *scratch = *(uint8_t **)(ctx + 0xB8);
    double *temp_segs = (double *)(scratch + 0x100200);
    int32_t seg_cnt = 0;

    double end_x = x0;
    double end_y = y0;
    double used_ticks = 0.0;

    if (full_ticks >= 1.0)
    {
        end_x = x0 + vx * full_ticks;
        end_y = y0 + vy * full_ticks;
        temp_segs[1] = x0;
        temp_segs[2] = y0;
        temp_segs[3] = vx;
        temp_segs[4] = vy;
        temp_segs[5] = full_ticks;
        seg_cnt = 1;
        used_ticks = full_ticks;
    }

    if (used_ticks < rem_horizon && (end_x != x1 || end_y != y1))
    {
        double *s = temp_segs + 1 + seg_cnt * 5;
        s[0] = end_x;
        s[1] = end_y;
        s[2] = x1 - end_x;
        s[3] = y1 - end_y;
        s[4] = 1.0;
        end_x = x1;
        end_y = y1;
        used_ticks += 1.0;
        seg_cnt += 1;
    }

    if (used_ticks < rem_horizon)
    {
        double *s = temp_segs + 1 + seg_cnt * 5;
        s[0] = end_x;
        s[1] = end_y;
        s[2] = 0.0;
        s[3] = 0.0;
        s[4] = rem_horizon - used_ticks;
        seg_cnt += 1;
    }

    temp_segs[0] = (double)seg_cnt;
    if (seg_cnt > MAX_SCRATCH_CANDIDATES)
    {
        *(int32_t *)(ctx + 0x100) = 1;
        return 0.0;
    }

    int32_t slot = *(int32_t *)(route_pack + 0x28);
    uint8_t *routes_base = *(uint8_t **)(route_pack + 0x10);
    double *dst_route = (double *)(routes_base + (int64_t)slot * ROUTE_STRIDE_BYTES);

    int32_t prefix_cnt = 0;
    if (time_offset > 0.0 && base_route)
    {
        int32_t base_segs = (int32_t)base_route[4];
        double rem_prefix = time_offset;
        for (int32_t i = 0; i < base_segs && rem_prefix > 0.0; ++i)
        {
            double *bseg = base_route + 5 + i * 5;
            double bdt = bseg[4];
            if (isnan(bdt) || bdt <= 0.0)
            {
                continue;
            }
            double take = (bdt < rem_prefix) ? bdt : rem_prefix;
            if (take > 0.0)
            {
                double *dseg = dst_route + 5 + prefix_cnt * 5;
                dseg[0] = bseg[0];
                dseg[1] = bseg[1];
                dseg[2] = bseg[2];
                dseg[3] = bseg[3];
                dseg[4] = take;
                prefix_cnt += 1;
            }
            rem_prefix -= take;
        }
    }

    int32_t total_segs = prefix_cnt + seg_cnt;
    if (total_segs > MAX_ROUTE_SEGMENTS)
    {
        *(int32_t *)(ctx + 0x100) = 1;
        return 0.0;
    }

    for (int32_t i = 0; i < seg_cnt; ++i)
    {
        double *s = temp_segs + 1 + i * 5;
        double *d = dst_route + 5 + (prefix_cnt + i) * 5;
        d[0] = s[0];
        d[1] = s[1];
        d[2] = s[2];
        d[3] = s[3];
        d[4] = s[4];
    }

    dst_route[0] = ROUTE_TYPE_ACTIVE;
    dst_route[1] = x1;
    dst_route[2] = y1;
    dst_route[3] = 0.0;
    dst_route[4] = (double)total_segs;

    double *mid_indices = *(double **)(route_pack + 0x18);
    double *cand_indices = *(double **)route_pack;
    mid_indices[slot] = (double)route_tag;
    cand_indices[slot] = (double)slot;
    *(int32_t *)(route_pack + 0x28) = slot + 1;

    return (double)slot;
}

void kfn_055(uint8_t *rows, int32_t count, double *out_indices, int64_t unused_v0, double no_hit_val)
{
    (void)unused_v0;
    if (count < 1)
    {
        return;
    }

    int32_t idx[256];
    for (int32_t i = 0; i < count; ++i)
    {
        idx[i] = i;
    }

    for (int32_t i = 1; i < count; ++i)
    {
        int32_t key = idx[i];
        const double *ra = (const double *)(rows + (int64_t)key * SCORE_ROW_BYTES);
        int32_t j = i - 1;

        while (j >= 0)
        {
            const double *rb = (const double *)(rows + (int64_t)idx[j] * SCORE_ROW_BYTES);
            double hit_a = ra[1];
            double hit_b = rb[1];
            bool a_better = false;

            if (hit_a != hit_b)
            {
                if (hit_a == no_hit_val)
                {
                    a_better = true;
                }
                else if (hit_b == no_hit_val)
                {
                    a_better = false;
                }
                else
                {
                    a_better = (hit_a > hit_b);
                }
            }
            else if (hit_a == no_hit_val)
            {
                double clr_a = ra[2];
                double clr_b = rb[2];
                bool safe_a = (clr_a >= SAFE_CLEARANCE_THRESHOLD);
                bool safe_b = (clr_b >= SAFE_CLEARANCE_THRESHOLD);
                if (safe_a != safe_b)
                {
                    a_better = safe_a;
                }
                else if (safe_a && ra[5] != rb[5])
                {
                    a_better = (ra[5] < rb[5]);
                }
                else if (clr_a != clr_b)
                {
                    a_better = (clr_a > clr_b);
                }
                else if (ra[4] != rb[4])
                {
                    a_better = (ra[4] < rb[4]);
                }
                else
                {
                    a_better = (ra[3] < rb[3]);
                }
            }
            else
            {
                double clr_a = ra[2];
                double clr_b = rb[2];
                bool near_a = (clr_a >= NEG_CLEARANCE_THRESHOLD);
                bool near_b = (clr_b >= NEG_CLEARANCE_THRESHOLD);
                if (near_a != near_b)
                {
                    a_better = near_a;
                }
                else if (ra[5] != rb[5])
                {
                    a_better = (ra[5] < rb[5]);
                }
                else if (clr_a != clr_b)
                {
                    a_better = (clr_a > clr_b);
                }
                else if (ra[4] != rb[4])
                {
                    a_better = (ra[4] < rb[4]);
                }
                else
                {
                    a_better = (ra[3] < rb[3]);
                }
            }

            if (!a_better)
            {
                break;
            }
            idx[j + 1] = idx[j];
            --j;
        }
        idx[j + 1] = key;
    }

    for (int32_t i = 0; i < count; ++i)
    {
        out_indices[i] = (double)idx[i];
    }
}

static double point_to_segment_dist(double px, double py, double ax, double ay, double bx, double by)
{
    double abx = bx - ax;
    double aby = by - ay;
    double len_sq = abx * abx + aby * aby;
    if (len_sq <= 0.0)
    {
        return hypot(px - ax, py - ay);
    }

    double t = ((px - ax) * abx + (py - ay) * aby) / len_sq;
    if (t < 0.0)
    {
        t = 0.0;
    }
    else if (t > 1.0)
    {
        t = 1.0;
    }

    double cx = ax + abx * t;
    double cy = ay + aby * t;
    return hypot(px - cx, py - cy);
}

int64_t kfn_036(
    unsigned int *eval_ctx, int64_t routes, int32_t route_idx, unsigned int mode, int64_t traj_x_ptr,
    int64_t traj_y_ptr, int64_t out_row, int64_t unused_a8, double no_hit_val
)
{
    (void)mode;
    (void)unused_a8;

    const double *route = (const double *)((const uint8_t *)routes + (int64_t)route_idx * ROUTE_STRIDE_BYTES);
    int32_t nseg = (int32_t)route[4];
    if (nseg < 1 || nseg > MAX_ROUTE_SEGMENTS)
    {
        return 6;
    }

    int32_t horizon = (int32_t)eval_ctx[3];
    if (horizon < 0 || horizon > MAX_HORIZON_INT)
    {
        return 7;
    }

    double *traj_x = (double *)traj_x_ptr;
    double *traj_y = (double *)traj_y_ptr;

    int32_t seg_i = 0;
    double seg_elapsed = 0.0;
    double cur_x = route[5];
    double cur_y = route[6];
    traj_x[0] = cur_x;
    traj_y[0] = cur_y;

    for (int32_t t = 1; t <= horizon; ++t)
    {
        double rem_step = 1.0;
        while (rem_step > 0.0 && seg_i < nseg)
        {
            const double *seg = route + 5 + seg_i * 5;
            double seg_dur = seg[4];
            if (isnan(seg_dur) || seg_dur <= 0.0)
            {
                seg_i += 1;
                seg_elapsed = 0.0;
                continue;
            }

            double avail = seg_dur - seg_elapsed;
            double step = (avail < rem_step) ? avail : rem_step;
            cur_x += seg[2] * step;
            cur_y += seg[3] * step;
            seg_elapsed += step;
            rem_step -= step;

            if (seg_elapsed >= seg_dur)
            {
                seg_i += 1;
                seg_elapsed = 0.0;
            }
        }
        traj_x[t] = cur_x;
        traj_y[t] = cur_y;
    }

    int32_t threat_count = (int32_t)eval_ctx[0];
    int32_t area_count = (int32_t)eval_ctx[1];
    const uint8_t *hdr_base = *(const uint8_t **)((uint8_t *)eval_ctx + 0x28);
    const uint8_t *seg_base = *(const uint8_t **)((uint8_t *)eval_ctx + 0x30);
    double own_radius = *(double *)((uint8_t *)eval_ctx + 0x40);

    double first_hit_tick = no_hit_val;
    double min_clearance = 1e9;
    double damage_ticks = 0.0;
    double distinct_hits = 0.0;

    for (int32_t i = 0; i < threat_count; ++i)
    {
        const threat_header *hdr = (const threat_header *)(hdr_base + (int64_t)i * THREAT_HEADER_BYTES);
        const threat_segment *segs = (const threat_segment *)(seg_base + (int64_t)i * THREAT_SEGMENTS_STRIDE);

        int32_t last_tick = (int32_t)hdr->end_tick;
        if (last_tick < 0)
        {
            continue;
        }
        if (last_tick >= horizon)
        {
            last_tick = horizon - 1;
        }

        bool hit_this_threat = false;

        if (hdr->steer_ticks > 0.0)
        {
            double px = segs[0].x0;
            double py = segs[0].y0;
            double vx = hdr->vx;
            double vy = hdr->vy;
            double spd = hypot(vx, vy);
            double dir_x = (spd > 0.0) ? (vx / spd) : 0.0;
            double dir_y = (spd > 0.0) ? (vy / spd) : 0.0;
            double cos_turn = hdr->max_turn_cos;
            double sin_turn = hdr->max_turn_sin;

            for (int32_t t = 0; t <= last_tick; ++t)
            {
                double tx = traj_x[t + 1];
                double ty = traj_y[t + 1];

                if ((double)t < hdr->steer_ticks && spd > 0.0)
                {
                    double to_x = tx - px;
                    double to_y = ty - py;
                    double to_len = hypot(to_x, to_y);
                    if (to_len > 0.0)
                    {
                        double ux = to_x / to_len;
                        double uy = to_y / to_len;
                        double dot = dir_x * ux + dir_y * uy;
                        double cross = dir_x * uy - dir_y * ux;
                        if (dot >= cos_turn)
                        {
                            dir_x = ux;
                            dir_y = uy;
                        }
                        else
                        {
                            double s = (cross >= 0.0) ? sin_turn : -sin_turn;
                            double nx = dir_x * cos_turn - dir_y * s;
                            double ny = dir_x * s + dir_y * cos_turn;
                            dir_x = nx;
                            dir_y = ny;
                        }
                    }
                }

                double nx = px + dir_x * spd;
                double ny = py + dir_y * spd;
                double r = (segs[t].r0 > segs[t].r1) ? segs[t].r0 : segs[t].r1;
                double dist = point_to_segment_dist(tx, ty, px, py, nx, ny) - r;

                if (dist <= 0.0)
                {
                    double hit_t = (double)(t + 1);
                    if (hit_t < first_hit_tick)
                    {
                        first_hit_tick = hit_t;
                    }
                    damage_ticks += 1.0;
                    hit_this_threat = true;
                }
                if (dist < min_clearance)
                {
                    min_clearance = dist;
                }

                px = nx;
                py = ny;
            }
        }
        else
        {
            for (int32_t t = 0; t <= last_tick; ++t)
            {
                const threat_segment *s = &segs[t];
                double tx = traj_x[t + 1];
                double ty = traj_y[t + 1];
                double r = (s->r0 > s->r1) ? s->r0 : s->r1;
                double dist = point_to_segment_dist(tx, ty, s->x0, s->y0, s->x1, s->y1) - r;

                if (dist <= 0.0)
                {
                    double hit_t = (double)(t + 1);
                    if (hit_t < first_hit_tick)
                    {
                        first_hit_tick = hit_t;
                    }
                    damage_ticks += 1.0;
                    hit_this_threat = true;
                }
                if (dist < min_clearance)
                {
                    min_clearance = dist;
                }
            }
        }

        if (hit_this_threat)
        {
            distinct_hits += 1.0;
        }
    }

    if (area_count > 0 && hdr_base)
    {
        const uint8_t *area_hdr_base = hdr_base + AREA_HEADERS_OFFSET;
        const uint8_t *area_tbl_base = hdr_base + AREA_TABLE_OFFSET;

        for (int32_t a = 0; a < area_count; ++a)
        {
            const double *ahdr = (const double *)(area_hdr_base + (int64_t)a * AREA_HEADER_STRIDE);
            const double *atbl = (const double *)(area_tbl_base + (int64_t)a * AREA_TABLE_STRIDE);
            bool hit_area = false;

            for (int32_t t = 0; t < horizon; ++t)
            {
                if (atbl[t * 2] == 0.0)
                {
                    continue;
                }
                double eff_r = own_radius + atbl[t * 2 + 1] - AREA_RADIUS_OFFSET;
                double dist = hypot(traj_x[t + 1] - ahdr[0], traj_y[t + 1] - ahdr[1]) - eff_r;

                if (dist <= 0.0)
                {
                    double hit_t = (double)(t + 1);
                    if (hit_t < first_hit_tick)
                    {
                        first_hit_tick = hit_t;
                    }
                    damage_ticks += 1.0;
                    hit_area = true;
                }
                if (dist < min_clearance)
                {
                    min_clearance = dist;
                }
            }

            if (hit_area)
            {
                distinct_hits += 1.0;
            }
        }
    }

    double *row = (double *)out_row;
    row[0] = (double)route_idx;
    row[1] = first_hit_tick;
    row[2] = min_clearance;
    row[3] = damage_ticks;
    row[4] = distinct_hits;
    row[5] = 0.0;
    row[6] = 0.0;
    row[7] = 0.0;

    return 0;
}

int64_t kfn_038(
    int64_t ctx, int64_t cand_rows, int64_t route_pack, int32_t mode, int32_t base_offset, int32_t *eval_counter,
    int64_t out_buf
)
{
    (void)cand_rows;
    (void)mode;
    *(uint32_t *)out_buf = 0;

    int32_t cnt = *(int32_t *)(route_pack + 0x28);
    if (cnt <= 0)
    {
        return 0;
    }

    uint8_t *rows = *(uint8_t **)(route_pack + 0x30);
    double *mid_indices = *(double **)(route_pack + 0x18);
    double *cand_indices = *(double **)route_pack;
    uint8_t *routes = *(uint8_t **)(ctx + 0xC0);
    void *eval_ctx = *(void **)(ctx + 0xA0);
    double no_hit_val = *(double *)ctx;

    for (int32_t i = 0; i < cnt; ++i)
    {
        int32_t eidx = (int32_t)cand_indices[i];
        double *route = (double *)(routes + (int64_t)eidx * ROUTE_STRIDE_BYTES);
        double *row = (double *)(rows + (int64_t)i * SCORE_ROW_BYTES);

        int64_t rc = kfn_036(
            (unsigned int *)eval_ctx, (int64_t)routes, eidx, 0, *(int64_t *)(ctx + 0xA8), *(int64_t *)(ctx + 0xB0),
            (int64_t)row, 0, no_hit_val
        );
        if (rc != 0)
        {
            return rc;
        }

        int32_t nseg = (int32_t)route[4];
        double total_len = 0.0;
        for (int32_t s = 0; s < nseg; ++s)
        {
            double *seg = route + 5 + s * 5;
            double spd = hypot(seg[2], seg[3]);
            double dt = (seg[4] > 0.0) ? seg[4] : 0.0;
            total_len += spd * dt;
        }
        row[5] = total_len;
        row[6] = (double)i;
    }

    uint8_t *scratch = *(uint8_t **)(ctx + 0xB8);
    double *sorted_idx = (double *)(scratch + 0x100300);
    kfn_055(rows, cnt, sorted_idx, 0, no_hit_val);

    if (eval_counter)
    {
        *eval_counter += cnt;
    }

    int32_t best = -1;
    for (int32_t k = 0; k < cnt; ++k)
    {
        int32_t sidx = (int32_t)sorted_idx[k];
        if (sidx < 0 || sidx >= cnt)
        {
            continue;
        }
        if (best < 0)
        {
            best = sidx;
        }
        int32_t midx = (int32_t)mid_indices[sidx];
        int32_t eidx = (int32_t)cand_indices[midx];
        double *r = (double *)(routes + (int64_t)eidx * ROUTE_STRIDE_BYTES);
        if (r[0] == 0.0)
        {
            best = sidx;
            break;
        }
    }

    if (best < 0)
    {
        return 0;
    }

    double *best_row = (double *)(rows + (int64_t)best * SCORE_ROW_BYTES);
    int32_t best_midx = (int32_t)best_row[0];
    int32_t best_eidx = (int32_t)cand_indices[best_midx];
    double *best_route = (double *)(routes + (int64_t)best_eidx * ROUTE_STRIDE_BYTES);

    *(uint32_t *)out_buf = 1;
    *(int32_t *)(out_buf + 0x04) = best_midx + base_offset;
    *(int32_t *)(out_buf + 0x0C) = mode;
    *(double *)(out_buf + 0x18) = mid_indices[best_midx];
    memcpy((uint8_t *)out_buf + 0x20, best_row, SCORE_ROW_BYTES);
    *(double *)(out_buf + 0x60) = best_route[1];
    *(double *)(out_buf + 0x68) = best_route[2];
    memcpy((uint8_t *)out_buf + 0x70, best_route, ROUTE_STRIDE_BYTES);

    return 0;
}

void kfn_044(
    int64_t threat_ctx, int64_t inputs_ptr, int32_t threat_count, const uint8_t *area_inputs, int32_t area_count,
    int32_t horizon_ticks, double *work_buf, int32_t include_own_radius, double own_radius
)
{
    uint8_t *base = (uint8_t *)work_buf;
    uint8_t *seg_base = base + THREAT_SEGMENTS_OFFSET;
    uint8_t *area_hdr_base = base + AREA_HEADERS_OFFSET;
    uint8_t *area_tbl_base = base + AREA_TABLE_OFFSET;

    *(int32_t *)(threat_ctx + 0x00) = threat_count;
    *(int32_t *)(threat_ctx + 0x04) = area_count;
    *(int32_t *)(threat_ctx + 0x08) = horizon_ticks;
    *(double *)(threat_ctx + 0x10) = own_radius;
    *(int32_t *)(threat_ctx + 0x48) = 0;
    *(int64_t *)(threat_ctx + 0x18) = inputs_ptr;
    *(const uint8_t **)(threat_ctx + 0x20) = area_inputs;
    *(double **)(threat_ctx + 0x28) = work_buf;
    *(uint8_t **)(threat_ctx + 0x38) = area_hdr_base;

    double add_radius = include_own_radius ? own_radius : 0.0;

    for (int32_t i = 0; i < threat_count; ++i)
    {
        const double *in = (const double *)((const uint8_t *)inputs_ptr + (int64_t)i * THREAT_INPUT_STRIDE);
        double *hdr = (double *)(base + (int64_t)i * THREAT_HEADER_BYTES);
        double *segs = (double *)(seg_base + (int64_t)i * THREAT_SEGMENTS_STRIDE);

        double x = in[0];
        double y = in[1];
        double vx = in[2];
        double vy = in[3];
        double spd = hypot(vx, vy);
        double ttl = in[8];
        double extra_len = in[9];
        double rem_range = in[11];

        int32_t max_tick = horizon_ticks;
        if (!isnan(ttl))
        {
            double f_ttl = floor(ttl);
            if (f_ttl < MAX_SIM_HORIZON_TICKS)
            {
                int32_t i_ttl = (int32_t)f_ttl;
                if (i_ttl < max_tick)
                {
                    max_tick = i_ttl;
                }
            }
        }

        double ux = (spd > 0.0) ? (vx / spd) : 0.0;
        double uy = (spd > 0.0) ? (vy / spd) : 0.0;
        double acc_dist = extra_len;
        int32_t last_tick = -1;

        for (int32_t t = 0; t <= max_tick; ++t)
        {
            double dt = (double)t;
            double sx = x + vx * dt;
            double sy = y + vy * dt;
            double ex = sx + vx;
            double ey = sy + vy;

            double next_dist = extra_len + spd * (dt + 1.0);
            if (spd > 0.0 && next_dist > rem_range)
            {
                double rem = rem_range - acc_dist;
                if (rem <= 0.0)
                {
                    ex = sx;
                    ey = sy;
                }
                else
                {
                    ex = sx + ux * rem;
                    ey = sy + uy * rem;
                }
            }

            double r_rate = in[5];
            double r_lim = in[6];
            double r0 = in[4] + r_rate * dt;
            double r1 = in[4] + r_rate * (dt + 1.0);
            if (r_rate > 0.0)
            {
                if (r0 > r_lim)
                    r0 = r_lim;
                if (r1 > r_lim)
                    r1 = r_lim;
            }
            else if (r_rate < 0.0)
            {
                if (r0 < r_lim)
                    r0 = r_lim;
                if (r1 < r_lim)
                    r1 = r_lim;
            }
            if (r0 < 0.0)
                r0 = 0.0;
            if (r1 < 0.0)
                r1 = 0.0;

            double *seg = segs + t * 8;
            seg[0] = sx;
            seg[1] = sy;
            seg[2] = ex;
            seg[3] = ey;
            seg[4] = r0 + add_radius;
            seg[5] = r1 + add_radius;
            seg[6] = (sx + ex) * STEP_FALLBACK_SCALE;
            seg[7] = (sy + ey) * STEP_FALLBACK_SCALE;

            last_tick = t;
            acc_dist = next_dist;
            if (spd > 0.0 && acc_dist >= rem_range)
            {
                break;
            }
        }

        hdr[0] = (double)last_tick;
        hdr[1] = vx;
        hdr[2] = vy;
        hdr[4] = (in[10] > 0.0) ? ceil(in[10]) : 0.0;
        hdr[5] = (double)i;
        hdr[6] = (in[13] > 0.0) ? in[13] : 0.0;
        if (last_tick >= 0)
        {
            double *first_seg = segs;
            double *last_seg = segs + last_tick * 8;
            hdr[8] = first_seg[6];
            hdr[9] = first_seg[7];
            hdr[10] = (first_seg[4] < last_seg[4]) ? first_seg[4] : last_seg[4];
            hdr[11] = (first_seg[5] > last_seg[5]) ? first_seg[5] : last_seg[5];
        }
    }

    if (area_inputs && area_count > 0)
    {
        for (int32_t a = 0; a < area_count; ++a)
        {
            const double *ain = (const double *)(area_inputs + (int64_t)a * 72);
            double *ahdr = (double *)(area_hdr_base + (int64_t)a * AREA_HEADER_STRIDE);
            double *atbl = (double *)(area_tbl_base + (int64_t)a * AREA_TABLE_STRIDE);

            ahdr[0] = ain[0];
            ahdr[1] = ain[1];
            ahdr[2] = ain[6];

            double max_r = 0.0;
            double first_active = -1.0;
            double last_active = -1.0;

            for (int32_t t = 0; t <= horizon_ticks; ++t)
            {
                double dt = (double)t;
                double t_start = ain[4];
                double t_end = ain[5];
                if (dt + 1.0 < t_start || dt >= t_end)
                {
                    atbl[t * 2] = 0.0;
                    atbl[t * 2 + 1] = 0.0;
                    continue;
                }

                double r = ain[3];
                if (t_end > t_start)
                {
                    double k = (dt - t_start) / (t_end - t_start);
                    if (k < 0.0)
                        k = 0.0;
                    if (k > 1.0)
                        k = 1.0;
                    r = ain[2] + (ain[3] - ain[2]) * k;
                }
                if (r < 0.0)
                    r = 0.0;

                atbl[t * 2] = 1.0;
                atbl[t * 2 + 1] = r;
                if (first_active < 0.0)
                {
                    first_active = dt;
                }
                last_active = dt;
                if (r > max_r)
                {
                    max_r = r;
                }
            }

            ahdr[3] = max_r;
            ahdr[4] = first_active;
            ahdr[5] = last_active;
        }
    }

    double max_dmg_tick = 0.0;
    for (int32_t i = 0; i < threat_count; ++i)
    {
        const double *hdr = (const double *)(base + (int64_t)i * THREAT_HEADER_BYTES);
        if (hdr[12] > max_dmg_tick)
        {
            max_dmg_tick = hdr[12];
        }
    }
    for (int32_t a = 0; a < area_count; ++a)
    {
        const double *ahdr = (const double *)(area_hdr_base + (int64_t)a * AREA_HEADER_STRIDE);
        if (ahdr[6] > max_dmg_tick)
        {
            max_dmg_tick = ahdr[6];
        }
    }
    *(double *)(threat_ctx + 0x40) = max_dmg_tick;
}

int64_t kfn_042(
    int64_t ctx, int64_t cand_rows, int64_t cand_indices, int32_t cand_count, int32_t has_manual, int64_t dir_table,
    int32_t *eval_counter, uint32_t *out_buf
)
{
    uint8_t *scratch = *(uint8_t **)(ctx + 0xB8);
    double speed = *(double *)(ctx + 0x28);
    double ray_dist = speed * BASE_RAY_TICKS;

    uint64_t route_pack[16];
    memset(route_pack, 0, sizeof(route_pack));
    route_pack[0] = (uint64_t)(scratch + 0xF4100);
    route_pack[1] = route_pack[0];
    route_pack[2] = *(uint64_t *)(ctx + 0xC0);
    route_pack[3] = route_pack[0];
    route_pack[4] = (uint64_t)(scratch + 0xE8700);
    route_pack[5] = 0;
    route_pack[6] = (uint64_t)(scratch + 0xE8900);

    *(int32_t *)(ctx + 0x100) = 0;
    if (eval_counter)
    {
        *eval_counter = 0;
    }
    out_buf[0] = 0;

    uint8_t *routes = *(uint8_t **)(ctx + 0xC0);
    int32_t base_added = 0;

    for (int32_t i = 0; i < cand_count && base_added <= MAX_BASE_THREATS; ++i)
    {
        const double *crow = (const double *)((const uint8_t *)cand_rows + (int64_t)i * SCORE_ROW_BYTES);
        int32_t ridx = (int32_t)crow[0];
        const double *route = (const double *)(routes + (int64_t)ridx * ROUTE_STRIDE_BYTES);

        if (route[0] == 0.0 && has_manual)
        {
            int32_t nseg = (int32_t)route[4];
            double total_dur = 0.0;
            for (int32_t s = 0; s < nseg; ++s)
            {
                const double *seg = route + 5 + s * 5;
                total_dur += seg[4];
            }
            if (total_dur >= FAN_STEP_INTERVAL && total_dur <= DEFAULT_HORIZON_TICKS)
            {
                double start_x = route[5];
                double start_y = route[6];
                double end_x = route[1];
                double end_y = route[2];
                double perp_x = -(end_y - start_y);
                double perp_y = end_x - start_x;
                double plen = hypot(perp_x, perp_y);
                if (plen > 0.0)
                {
                    double ux = perp_x / plen;
                    double uy = perp_y / plen;
                    for (int32_t side = 0; side < 2; ++side)
                    {
                        double sx = (side == 0) ? ux : -ux;
                        double sy = (side == 0) ? uy : -uy;
                        double tx = 0.0;
                        double ty = 0.0;
                        if (kfn_056(ctx, &tx, &ty, end_x, end_y, sx, sy, ray_dist)
                            || kfn_056(ctx, &tx, &ty, end_x, end_y, sx, sy, ray_dist * STEP_FALLBACK_SCALE))
                        {
                            kfn_057(ctx, (int64_t)route_pack, NULL, i, 0.0, end_x, end_y, tx, ty);
                            base_added += 1;
                        }
                    }
                }
            }
        }
    }

    uint32_t stage1_out[128];
    memset(stage1_out, 0, sizeof(stage1_out));
    int64_t rc = kfn_038(ctx, cand_rows, (int64_t)route_pack, 1, 0, eval_counter, (int64_t)stage1_out);
    if (rc != 0)
    {
        return rc;
    }

    if (stage1_out[0] != 0)
    {
        double no_hit_val = *(double *)ctx;
        double hit_tick = *(double *)((uint8_t *)stage1_out + 0x28);
        if (hit_tick == no_hit_val && has_manual)
        {
            memcpy(out_buf, stage1_out, 0x1F0);
            return 0;
        }
    }

    int32_t *uniq_keys = (int32_t *)(scratch + 0xF1400);
    int32_t *uniq_idx = (int32_t *)(scratch + 0xF1800);
    double *uniq_dur = (double *)(scratch + 0xF1C00);
    int32_t uniq_cnt = 0;

    for (int32_t i = 0; i < cand_count; ++i)
    {
        const double *crow = (const double *)((const uint8_t *)cand_rows + (int64_t)i * SCORE_ROW_BYTES);
        int32_t ridx = (int32_t)crow[0];
        const double *route = (const double *)(routes + (int64_t)ridx * ROUTE_STRIDE_BYTES);
        int32_t nseg = (int32_t)route[4];
        if (nseg < 1)
        {
            continue;
        }

        double dur = 0.0;
        for (int32_t s = 0; s < nseg; ++s)
        {
            dur += route[5 + s * 5 + 4];
        }

        double vx = route[7];
        double vy = route[8];
        double vlen = hypot(vx, vy);
        double ux = (vlen > 0.0) ? (vx / vlen) : 0.0;
        double uy = (vlen > 0.0) ? (vy / vlen) : 0.0;

        int32_t kx = (int32_t)llround(ux * DIR_SCALE_ROUND) + DIR_KEY_OFFSET;
        int32_t ky = (int32_t)llround(uy * DIR_SCALE_ROUND) + DIR_KEY_OFFSET;
        int32_t key = kx * DIR_KEY_STRIDE + ky;

        int32_t found = -1;
        for (int32_t u = 0; u < uniq_cnt; ++u)
        {
            if (uniq_keys[u] == key)
            {
                found = u;
                break;
            }
        }

        if (found < 0)
        {
            uniq_keys[uniq_cnt] = key;
            uniq_idx[uniq_cnt] = i;
            uniq_dur[uniq_cnt] = dur;
            uniq_cnt += 1;
        }
        else if (dur > uniq_dur[found])
        {
            uniq_idx[found] = i;
            uniq_dur[found] = dur;
        }
    }

    int32_t base_offset = (int32_t)route_pack[5];
    const double *dirs = (const double *)((const uint8_t *)dir_table + 576);
    double own_x = *(double *)(ctx + 0x18);
    double own_y = *(double *)(ctx + 0x20);

    for (int32_t u = 0; u < uniq_cnt; ++u)
    {
        if ((int32_t)route_pack[5] >= MAX_TWO_SEG_CANDIDATES)
        {
            break;
        }

        int32_t cidx = uniq_idx[u];
        const double *crow = (const double *)((const uint8_t *)cand_rows + (int64_t)cidx * SCORE_ROW_BYTES);
        int32_t ridx = (int32_t)((const double *)cand_indices)[cidx];
        double *route = (double *)(routes + (int64_t)ridx * ROUTE_STRIDE_BYTES);
        int32_t nseg = (int32_t)route[4];
        double max_t = uniq_dur[u];
        if (max_t > FAN_MAX_OFFSET_TICKS)
        {
            max_t = FAN_MAX_OFFSET_TICKS;
        }

        for (double t_off = FAN_STEP_INTERVAL; t_off <= max_t; t_off += FAN_STEP_INTERVAL)
        {
            if ((int32_t)route_pack[5] >= MAX_TWO_SEG_CANDIDATES)
            {
                break;
            }

            double px = own_x;
            double py = own_y;
            double rem = t_off;
            for (int32_t s = 0; s < nseg && rem > 0.0; ++s)
            {
                const double *seg = route + 5 + s * 5;
                double step = (seg[4] < rem) ? seg[4] : rem;
                px = seg[0] + seg[2] * step;
                py = seg[1] + seg[3] * step;
                rem -= step;
            }

            for (int32_t d = 0; d < FAN_DIRECTION_COUNT; ++d)
            {
                if ((int32_t)route_pack[5] >= MAX_TWO_SEG_CANDIDATES)
                {
                    break;
                }

                double dx = dirs[d * 2];
                double dy = dirs[d * 2 + 1];
                double tx = 0.0;
                double ty = 0.0;
                if (kfn_056(ctx, &tx, &ty, px, py, dx, dy, ray_dist)
                    || kfn_056(ctx, &tx, &ty, px, py, dx, dy, ray_dist * STEP_FALLBACK_SCALE))
                {
                    kfn_057(ctx, (int64_t)route_pack, route, cidx, t_off, px, py, tx, ty);
                }
            }
        }
        (void)crow;
    }

    uint32_t stage2_out[128];
    memset(stage2_out, 0, sizeof(stage2_out));
    rc = kfn_038(ctx, cand_rows, (int64_t)route_pack, 2, base_offset, eval_counter, (int64_t)stage2_out);
    if (rc != 0)
    {
        return rc;
    }

    if (stage2_out[0] != 0)
    {
        memcpy(out_buf, stage2_out, 0x1F0);
    }
    else if (stage1_out[0] != 0)
    {
        memcpy(out_buf, stage1_out, 0x1F0);
    }

    return 0;
}

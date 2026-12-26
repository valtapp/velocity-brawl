// anode_engine.h
// Petit moteur autonome autour du noyau Anode.
// Le mod (JavaScript) n'a qu'a appeler ces fonctions via NativeFunction.
// Aucune dependance autre que le noyau et la libm.
#ifndef ANODE_ENGINE_H
#define ANODE_ENGINE_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define ANODE_OK 0
#define ANODE_ERR_ARG 1
#define ANODE_ERR_NOMEM 2
#define ANODE_ERR_LIMIT 3

#define ANODE_MAX_THREATS 64
#define ANODE_MAX_AREAS 32
#define ANODE_MAX_CANDIDATES 32
#define ANODE_MAX_HORIZON 40

// Entree de anode_engine_set_threats : 14 doubles par menace (112 octets, format kfn_044).
//   [0] x  [1] y  [2] vx  [3] vy  [4] rayon  [5] vitesse_rayon  [6] rayon_limite
//   [7] degats  [8] ttl  [9] extra_len  [10] ticks_virage  [11] portee_restante
//   [12] (reserve)  [13] cos_angle_max_virage
// Entree de anode_engine_set_threats : 9 doubles par zone (72 octets, format kfn_044).
//   [0] x  [1] y  [2] rayon_debut  [3] rayon_fin  [4] tick_debut  [5] tick_fin  [6] reserve

typedef struct anode_engine anode_engine;

// Cycle de vie
anode_engine *anode_engine_create(void);
void anode_engine_destroy(anode_engine *e);

// Carte : copie les tableaux dans le moteur. Retourne ANODE_OK ou une erreur.
int anode_engine_set_map(anode_engine *e, int32_t tiles_x, int32_t tiles_y, int32_t origin_x, int32_t origin_y,
                         int32_t stride_x, int32_t stride_y, const uint8_t *tile_flags,
                         const uint16_t *subtile_masks, int32_t check_tiles, int32_t check_subtiles);

// Etat du joueur
void anode_engine_set_own(anode_engine *e, double x, double y, double speed, double radius);
void anode_engine_set_bounds(anode_engine *e, int32_t enabled, double min_x, double min_y, double max_x,
                             double max_y);

// Menaces et zones, puis construction des tables (kfn_044) avec le nombre de ticks voulu.
int anode_engine_set_threats(anode_engine *e, const double *inputs, int32_t count, const double *areas,
                             int32_t area_count, int32_t horizon_ticks);

// Candidates de base (routes au format 288 octets chacune, voir INTEGRATION.md).
// has_manual = 1 si les routes de type 0 sont des routes manuelles.
// Remplit le resultat interne ; lire ensuite avec anode_engine_result_*.
int anode_engine_plan(anode_engine *e, const uint8_t *routes_blob, int32_t candidate_count,
                      int32_t has_manual);

// Lecture du resultat
int anode_engine_has_result(const anode_engine *e);
double anode_engine_result_x(const anode_engine *e);
double anode_engine_result_y(const anode_engine *e);
double anode_engine_result_hit_tick(const anode_engine *e);
int anode_engine_result_mode(const anode_engine *e);
int anode_engine_result_route(const anode_engine *e, uint8_t *out288);

#ifdef __cplusplus
}
#endif

#endif // ANODE_ENGINE_H

// test_engine.c
// Test de fumee du moteur Anode sur un monde synthetique.
// But : verifier que le moteur tourne, qu'une route sure est trouvee et que
// le resultat ne reste pas sur la trajectoire du projectile.
#include "anode_engine.h"
#include "anode_kernel_api.h"

#include <math.h>
#include <stdio.h>
#include <string.h>

#define MAP_TILES 20
#define TILES_TOTAL (MAP_TILES * MAP_TILES)

int main(void)
{
    uint8_t flags[TILES_TOTAL];
    uint16_t masks[TILES_TOTAL];
    memset(flags, 0, sizeof(flags)); // 0 = non bloque
    for (int i = 0; i < TILES_TOTAL; ++i)
        masks[i] = 0xFFFF; // tous les sous-carreaux ouverts

    anode_engine *e = anode_engine_create();
    if (!e)
    {
        printf("FAIL create\n");
        return 1;
    }

    int rc = anode_engine_set_map(e, MAP_TILES, MAP_TILES, 0, 0, MAP_TILES, MAP_TILES, flags, masks, 1, 1);
    if (rc != ANODE_OK)
    {
        printf("FAIL set_map %d\n", rc);
        return 1;
    }

    anode_engine_set_own(e, 450.0, 450.0, 200.0, 100.0);
    anode_engine_set_bounds(e, 0, 0, 0, 0, 0);

    // Une menace : projectile a x=1100, y=3050, qui va vers -x a 50/tick.
    // Il coupe la route "tout droit vers +y" vers le tick 13.
    double threats[14] = {0};
    threats[0] = 1100.0; // x
    threats[1] = 3050.0; // y
    threats[2] = -50.0;  // vx
    threats[3] = 0.0;    // vy
    threats[4] = 50.0;   // rayon
    threats[5] = 0.0;    // vitesse rayon
    threats[6] = 0.0;    // rayon limite
    threats[7] = 1000.0; // degats
    threats[8] = 40.0;   // ttl
    threats[9] = 0.0;    // extra len
    threats[10] = 0.0;   // ticks de virage
    threats[11] = 4000.0; // portee restante
    threats[12] = 0.0;
    threats[13] = 0.0;

    rc = anode_engine_set_threats(e, threats, 1, NULL, 0, 20);
    if (rc != ANODE_OK)
    {
        printf("FAIL set_threats %d\n", rc);
        return 1;
    }

    // Une route candidate manuelle : de (450,450) vers +y a 200/tick pendant 20 ticks.
    uint8_t route[AK_ROUTE_STRIDE_BYTES];
    memset(route, 0, sizeof(route));
    double *r = (double *)route;
    r[0] = 0.0;    // type 0 = route manuelle
    r[1] = 450.0;  // point d'arrivee x
    r[2] = 4450.0; // point d'arrivee y
    r[4] = 1.0;    // 1 segment
    r[5] = 450.0;  // x0
    r[6] = 450.0;  // y0
    r[7] = 0.0;    // vx
    r[8] = 200.0;  // vy
    r[9] = 20.0;   // duree du segment

    rc = anode_engine_plan(e, route, 1, 1);
    if (rc != ANODE_OK)
    {
        printf("FAIL plan %d\n", rc);
        return 1;
    }

    if (!anode_engine_has_result(e))
    {
        printf("FAIL aucun resultat\n");
        return 1;
    }

    double rx = anode_engine_result_x(e);
    double ry = anode_engine_result_y(e);
    double hit = anode_engine_result_hit_tick(e);
    int mode = anode_engine_result_mode(e);
    uint8_t out_route[AK_ROUTE_STRIDE_BYTES];
    int has_route = anode_engine_result_route(e, out_route);

    printf("resultat: x=%.2f y=%.2f hit_tick=%.1f mode=%d route=%d\n", rx, ry, hit, mode, has_route);

    int ok = 1;
    if (hit != 1.0e9)
    {
        printf("FAIL la route choisie est touchee (hit=%.1f)\n", hit);
        ok = 0;
    }
    if (fabs(rx - 450.0) < 100.0)
    {
        printf("FAIL la route choisie ne s'ecarte pas de la ligne x=450 (rx=%.2f)\n", rx);
        ok = 0;
    }
    if (!has_route)
    {
        printf("FAIL route de sortie absente\n");
        ok = 0;
    }
    if (!(rx >= 0.0 && rx <= 6000.0 && ry >= 0.0 && ry <= 6000.0))
    {
        printf("FAIL point de sortie hors carte (%.1f, %.1f)\n", rx, ry);
        ok = 0;
    }

    // Test sans menace : le planificateur doit quand meme repondre.
    rc = anode_engine_set_threats(e, NULL, 0, NULL, 0, 20);
    if (rc != ANODE_OK)
    {
        printf("FAIL set_threats vide %d\n", rc);
        ok = 0;
    }
    rc = anode_engine_plan(e, route, 1, 1);
    if (rc != ANODE_OK)
    {
        printf("FAIL plan sans menace %d\n", rc);
        ok = 0;
    }
    else
    {
        printf("sans menace: has_result=%d x=%.2f y=%.2f hit=%.1f\n", anode_engine_has_result(e),
               anode_engine_result_x(e), anode_engine_result_y(e), anode_engine_result_hit_tick(e));
    }

    anode_engine_destroy(e);
    printf(ok ? "OK\n" : "ECHEC\n");
    return ok ? 0 : 1;
}

#include "Jump.hpp"
extern "C" __attribute__((import_module("env"),import_name("jsRandom"))) double jsRandom();
static jump::Game game;
static double state[16 + 12 * jump::Game::capacity];

extern "C" {
void reset() { game.reset(jsRandom); }
void advance(double dt, int l, int r) { game.advance(dt,l,r); }
int helicopter() { return game.helicopter(); }
int afterRender() { return game.afterRender(); }

// Stable numeric layout independent of C++ padding. See Engine.ts.
double* snapshot() {
    auto out = state;
    *out++ = game.x; *out++ = game.y; *out++ = game.vx; *out++ = game.vy;
    *out++ = game.right; *out++ = game.score; *out++ = game.speedMark;
    *out++ = game.insurance; *out++ = game.boost; *out++ = game.boostStart;
    *out++ = game.over; *out++ = game.used; *out++ = game.top; *out++ = game.topMover;
    *out++ = game.accumulator; *out++ = game.count;
    for (int i=0; i<game.count; ++i) {
        const auto& p = game.platforms[i];
        *out++ = p.x; *out++ = p.y; *out++ = p.width; *out++ = p.type;
        *out++ = p.vx; *out++ = p.spring; *out++ = p.power; *out++ = p.hits;
        *out++ = p.falling; *out++ = p.fallVy; *out++ = p.anchor; *out++ = p.phase;
    }
    return state;
}
}

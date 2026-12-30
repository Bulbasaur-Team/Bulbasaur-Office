#include "Jump.hpp"
#include <cmath>
#include <cstdio>
#include <cstdint>

static uint32_t world, input;
static double next(uint32_t& n) {
    n = n * 1664525u + 1013904223u;
    return n / 4294967296.0;
}
static double randomWorld() { return next(world); }

int main() {
    jump::Game g;
    int seed, ended, runs = 0;
    double score,x,y;
    while (std::scanf("%d%d%lf%lf%lf", &seed,&ended,&score,&x,&y) == 5) {
        world = seed;
        input = seed + 1000;
        g.reset(randomWorld);
        double now=0, last=0;
        for(int f=0; f<30000 && !g.over; ++f) {
            if(f==2 && seed%2==0) g.helicopter();
            constexpr int times[] = {8,16,17,34,120};
            const double dt = times[int(next(input)*5)];
            now += dt;
            const bool left = next(input)<.35;
            const bool right = next(input)<.35;
            g.advance(dt,left,right);
            if(g.over || now-last>=1000.0/60) {
                last=now;
                g.afterRender();
            }
        }
        if(g.over!=ended || std::abs(g.score-score)>1e-8 ||
           std::abs(g.x-x)>1e-8 || std::abs(g.y-y)>1e-8) {
            std::fprintf(stderr,"Native mismatch seed %d\n",seed);
            return 1;
        }
        runs++;
    }
    std::printf("Native matches: %d\n",runs);
    return runs!=250;
}

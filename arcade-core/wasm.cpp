#include "Arcade.hpp"
extern "C" __attribute__((import_module("env"),import_name("random01"))) double random01();
static arcade::Pivvot p;
static arcade::Packer b;
static double state[128];
extern "C" {
void reset(){p.reset();b.reset();}
unsigned marks(unsigned g,unsigned a){return arcade::evaluate(g,a);}
double* pack(double dt,int dir){
    b.step(dt,dir,random01);
    double* out=state;
    *out++=b.box;*out++=b.score;*out++=b.over;*out++=b.count;
    for(int i=0;i<b.count;i++){
        auto& it=b.items[i];
        *out++=it.x;*out++=it.y;*out++=it.vy;*out++=it.image;
    }
    return state;
}
double* pivot(double dt,int dir,double clock){
    p.step(dt,dir,clock,random01);
    double* out=state;
    *out++=p.elapsed;*out++=p.distance;*out++=p.angle;*out++=p.over;
    *out++=p.loop;*out++=p.loopT;*out++=p.count;
    for(int i=0;i<p.count;i++){
        auto& o=p.obstacles[i];
        *out++=o.kind;*out++=o.s;*out++=o.side;*out++=o.depth;
        *out++=o.spin;*out++=o.phase;*out++=p.center(o).x;
    }
    return state;
}
}

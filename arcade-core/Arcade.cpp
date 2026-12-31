#include "Arcade.hpp"
#ifdef __wasm__
extern "C" __attribute__((import_module("env"),import_name("sine"))) double sine(double);
extern "C" __attribute__((import_module("env"),import_name("cosine"))) double cosine(double);
#else
#include <math.h>
static double sine(double a){return sin(a);}
static double cosine(double a){return cos(a);}
#endif
namespace arcade {
static double clamp(double n,double lo,double hi){return n<lo?lo:n>hi?hi:n;}
static double square(double n){return n*n;}
static double dist2(Point a,Point b){return square(a.x-b.x)+square(a.y-b.y);}
static double segment(Point p,Point a,Point b){
    double dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
    double t=len?clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/len,0,1):0;
    return dist2(p,{a.x+dx*t,a.y+dy*t});
}
static double cross(Point p,Point a,Point b){
    return (p.x-b.x)*(a.y-b.y)-(a.x-b.x)*(p.y-b.y);
}
void Packer::reset(){
    box=192; elapsed=0; timer=950; score=count=0; over=false;
}
void Packer::step(double dt,int dir,Random random){
    if(over)return;
    elapsed+=dt;
    double sec=elapsed/1000,frame=dt/16.67;
    box=clamp(box+dir*6.4*frame,0,384);
    timer-=dt;
    if(timer<=0 && count<20){
        bool bomb=random()<.18;
        double vy=2.4+sec*.045+random()*.6;
        items[count++]={23+random()*434,-46,vy,bomb?0:1+int(random()*6)};
        timer=clamp(950-sec*22,320,950);
    }
    int keep=0;
    for(int i=0;i<count;i++){
        Item it=items[i]; it.y+=it.vy*frame;
        if(it.y+23>=536 && it.x>box && it.x<box+96){
            if(!it.image){over=true;return;}
            score+=10;
        }else if(it.y<=623)items[keep++]=it;
    }
    count=keep;
}
constexpr double pi=3.141592653589793, tau=2*pi;
void Pivvot::reset(){
    elapsed=distance=angle=clock=cooldown=loopT=0;
    gate=1000; count=0; lastSide=1; loop=-1; over=false;
}
double Pivvot::road(double s){return 240+34*sine(s*(tau/760)+.6);}
Point Pivvot::center(const Obstacle& o) const {
    bool circle=o.kind==Circle || o.kind==Passed;
    return {road(o.s)+(circle?o.side*76:0),468+distance-o.s};
}
Point Pivvot::pivot() const {
    if(loop<0)return {road(distance),468};
    const auto& o=obstacles[loop];
    double a=(o.side==1?pi:0)-loopT*tau*o.side;
    return {center(o).x+76*cosine(a),468+76*sine(a)};
}
Point Pivvot::ball() const {
    auto p=pivot();
    return {p.x+100*sine(angle),p.y-100*cosine(angle)};
}
Triangle Pivvot::spike(const Obstacle& o) const {
    double slope=(road(o.s+.75)-road(o.s-.75))/1.5;
    double inv=1/__builtin_sqrt(1+slope*slope);
    auto p=center(o);
    double x=p.x+o.side*126*inv,y=p.y+o.side*126*slope*inv;
    return {{x+24*slope*inv,y-24*inv},{x-24*slope*inv,y+24*inv},
            {x-o.side*o.depth*inv,y-o.side*o.depth*slope*inv}};
}
Point Pivvot::blade(const Obstacle& o,int index) const {
    double a=clock/1000*o.spin+o.phase+index*tau/3;
    auto c=center(o);
    return {c.x+72*cosine(a),c.y+72*sine(a)};
}
bool Pivvot::hit(const Obstacle& o,Point p) const {
    auto c=center(o);
    if(o.kind==Passed || c.y < -160 || c.y>880)return false;
    if(o.kind==Circle)return dist2(c,p)<=square(46+14*.9);
    if(o.kind==Saw){
        for(int i=0;i<3;i++)if(segment(p,c,blade(o,i))<=square(14*.9+5))return true;
        return dist2(p,c)<=square(14*.9+14);
    }
    auto t=spike(o);
    double a=cross(p,t.a,t.b),b=cross(p,t.b,t.c),d=cross(p,t.c,t.a);
    if((a>=0&&b>=0&&d>=0)||(a<=0&&b<=0&&d<=0))return true;
    double r=square(14*.88);
    return segment(p,t.a,t.b)<=r || segment(p,t.b,t.c)<=r || segment(p,t.c,t.a)<=r;
}
void Pivvot::spawn(Random random){
    double s=distance+880;
    gate=clamp(1500-elapsed/1000*8.5,760,1500);
    if(count>14)return;
    if(cooldown<=0){
        if(elapsed>24000 && random()<.16){
            obstacles[count++]={Saw,s,0,0,random()<.5?-1.9:1.9,random()*tau};
            cooldown=3400; if(gate<1250)gate=1250; return;
        }
        if(elapsed>12000 && random()<.18){
            int side=random()<.5?-1:1;
            obstacles[count++]={Circle,s,side,0,0,0};
            cooldown=3400; if(gate<1250)gate=1250;
            if(random()<.35){
                obstacles[count++]={Circle,s+76*5.3,-side,0,0,0};
                gate=1800;
            }
            return;
        }
    }
    if(elapsed>24000 && random()<.17){
        obstacles[count++]={Spike,s,-1,80,0,0};
        obstacles[count++]={Spike,s,1,80,0,0};
        lastSide=random()<.5?-1:1;
    }else{
        lastSide=-lastSide;
        obstacles[count++]={Spike,s,lastSide,126,0,0};
    }
}
void Pivvot::step(double dt,int dir,double now,Random random){
    if(over)return;
    elapsed+=dt; clock=now;
    double sec=elapsed/1000;
    angle+=dir*clamp(4.5+sec*.006,4.5,5)*dt/1000;
    if(loop>=0){
        loopT=clamp(loopT+dt/1800,0,1);
        auto& o=obstacles[loop];
        if(dist2(ball(),{center(o).x,468})<=square(46+14*.9)){over=true;return;}
        if(loopT>=1){o.kind=Passed;loop=-1;loopT=0;}
        return;
    }
    distance+=clamp(350+sec*2.6,350,560)*dt/1000;
    cooldown=clamp(cooldown-dt,0,3400);
    gate-=dt;
    if(gate<=0)spawn(random);
    auto p=ball();
    for(int i=0;i<count;i++){
        const auto& o=obstacles[i];
        if(o.kind==Circle && o.s<=distance){
            if(hit(o,p))over=true;
            else loop=i;
            return;
        }
    }
    int keep=0;
    for(int i=0;i<count;i++){
        const auto& o=obstacles[i];
        if(hit(o,p)){over=true;return;}
        if(o.s>distance-(o.kind==Passed?448:412))obstacles[keep++]=o;
    }
    count=keep;
}
unsigned evaluate(unsigned guess,unsigned answer){
    unsigned marks=0,used=0;
    for(int i=0;i<5;i++){
        if(((guess^answer)>>(5*i)&31)==0){marks|=2u<<(2*i);used|=1u<<i;}
    }
    for(int i=0;i<5;i++){
        if((marks>>(2*i))&3)continue;
        for(int j=0;j<5;j++){
            if(!(used&(1u<<j)) && ((guess>>(5*i))&31)==((answer>>(5*j))&31)){
                marks|=1u<<(2*i);used|=1u<<j;break;
            }
        }
    }
    return marks;
}
}

#pragma once
namespace arcade {
using Random = double (*)();
struct Item { double x,y,vy; int image; }; // zero is a bomb
struct Packer {
    double box, elapsed, timer;
    int score, count;
    bool over;
    Item items[20];
    void reset();
    void step(double dt, int dir, Random random);
};
struct Point { double x,y; };
struct Triangle { Point a,b,c; };
enum Kind { Spike, Saw, Circle, Passed };
struct Obstacle {
    Kind kind;
    double s;
    int side;
    double depth, spin, phase;
};
struct Pivvot {
    double elapsed, distance, angle, gate, cooldown, loopT, clock;
    int lastSide, count, loop;
    bool over;
    Obstacle obstacles[16];
    void reset();
    void step(double dt, int dir, double now, Random random);
    static double road(double s);
    Point center(const Obstacle& o) const;
    Point pivot() const;
    Point ball() const;
    Triangle spike(const Obstacle& o) const;
    Point blade(const Obstacle& o,int index) const;
    void spawn(Random random);
    bool hit(const Obstacle& o, Point ball) const;
};
// Five 5-bit Russian letters, first in the least significant bits. Marks use 2 bits each.
unsigned evaluate(unsigned guess, unsigned answer);
}

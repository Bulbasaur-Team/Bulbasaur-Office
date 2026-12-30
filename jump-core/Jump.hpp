#pragma once
#include "Balance.hpp"

namespace jump {
enum Kind { Normal, Belt, Fragile, Safety, Mover };
enum Power { None, Heli, Jet, Rocket, Insurance, Wings };
struct Platform {
    double x, y, width, vx, fallVy, anchor, phase;
    Kind type;
    Power power;
    int hits;
    bool spring, falling;
};

struct Game {
    using Random = double (*)(); // Uniform [0,1).
    static constexpr int capacity = 32;
    Platform platforms[capacity];
    int count;
    double x, y, vx, vy, score, top, insurance, boostStart;
    double elapsed, accumulator, speedMark;
    Power boost;
    bool right, over, used, topMover;

    void reset(Random source, const Balance& settings = {});
    void advance(double dtMs, bool left, bool rightPressed);
    bool afterRender();
    bool helicopter();

private:
    Balance b;
    Random random;
    void spawn();
    void tick(int direction);
    void fly(Power power);
};
}

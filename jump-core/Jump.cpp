#include "Jump.hpp"
#ifdef __wasm__
extern "C" __attribute__((import_module("env"),import_name("jsSin"))) double jsSin(double);
#else
#include <math.h>
static double jsSin(double v) { return sin(v); }
#endif

namespace jump {
constexpr double W = 420, H = 640, scroll = H * .4;
constexpr double halfWidth = 22, halfHeight = 25, pad = 10, slack = 10;
constexpr double width = 68, height = 16, amplitudeGap = 28;
constexpr double pi = 3.141592653589793, hz = 90;

void Game::reset(Random source, const Balance& settings) {
    b = settings;
    random = source;
    x = W / 2;
    y = H - 90;
    vy = b.jump;
    vx = score = insurance = boostStart = elapsed = accumulator = 0;
    right = over = used = topMover = false;
    boost = None;
    speedMark = b.speedMin;
    top = H - 50;
    count = 1;
    platforms[0] = {x - width / 2, top, width, 0, 0, top, 0, Normal, None, 0, false, false};
    while (top > 0) spawn();
}

// Keep the original order of random draws, including short-circuit conditions.
void Game::spawn() {
    double gap = b.minGap + random() * (b.maxGap - b.minGap);
    if (topMover) gap += b.moverAmplitude;
    top -= gap;
    const double roll = random();
    const double fragileEnd = b.beltChance + b.fragileChance;
    const Kind kind = roll < b.beltChance ? Belt : roll < fragileEnd ? Fragile :
                      roll < fragileEnd + b.moverChance ? Mover : Normal;
    const bool spring = kind == Normal && random() < b.springChance;
    Power power = None;
    if (!spring && kind != Fragile) {
        const double r = random();
        const double insuranceEnd = b.rocketChance + b.insuranceChance;
        const double jetEnd = insuranceEnd + b.jetChance;
        power = r < b.rocketChance ? Rocket : r < insuranceEnd ? Insurance :
                r < jetEnd ? Jet : r < jetEnd + b.heliChance ? Heli : None;
    }
    const double px = random() * (W - width);
    const double speed = kind == Belt ? (random() < .5 ? -b.beltSpeed : b.beltSpeed) : 0;
    topMover = kind == Mover;
    const double phase = topMover ? random() * pi * 2 : 0;
    if (topMover) top -= b.moverAmplitude;
    const double py = topMover ? top + jsSin(phase) * b.moverAmplitude : top;
    if (count < capacity)
        platforms[count++] = {px, py, width, speed, 0, top, phase, kind, power, 0, spring, false};
}

void Game::fly(Power power) {
    boost = power;
    boostStart = score;
}

bool Game::helicopter() {
    if (used || over || boost != None) return false;
    used = true;
    fly(Heli);
    return true;
}

// The original renderer shows one frame below the screen before wing rescue.
bool Game::afterRender() {
    if (over || insurance <= 0 || y <= H + 2 * halfHeight) return false;
    insurance = 0;
    vy = b.wingVy;
    fly(Wings);
    return true;
}

void Game::advance(double dt, bool left, bool rightPressed) {
    if (over || dt <= 0) return;
    if (dt > 100) dt = 100;
    elapsed += dt;
    speedMark = b.speedMin + b.speedStep * (elapsed / b.speedStepMs);
    if (speedMark > b.speedMax) speedMark = b.speedMax;
    insurance = insurance > dt ? insurance - dt : 0;
    accumulator += dt;
    const double step = (1000 / hz) / (speedMark * b.speedFactor);
    while (!over && accumulator >= step) {
        tick(int(rightPressed) - int(left));
        accumulator -= step;
    }
}

void Game::tick(int direction) {
    vx = direction * b.move;
    if (vx != 0) right = vx > 0;
    x += vx;
    if (x < -halfWidth) x = W + halfWidth;
    else if (x > W + halfWidth) x = -halfWidth;

    for (int i = 0; i < count; ++i) {
        auto& p = platforms[i];
        if (p.type == Mover) {
            p.phase += (pi * 2) / (b.moverPeriod * hz);
            p.y = p.anchor + jsSin(p.phase) * b.moverAmplitude;
        } else if (p.type == Belt && !p.falling) {
            p.x += p.vx;
            if (p.x < 0 || p.x > W - p.width) p.vx *= -1;
        }
        if (p.falling) {
            p.fallVy += b.gravity;
            p.y += p.fallVy;
        }
    }

    for (int i = 0; boost == None && i < count; ++i) {
        auto& p = platforms[i];
        if (!p.power || p.falling) continue;
        const double size = p.power == Insurance ? 18 : 14;
        const double hw = p.power == Rocket ? 54 * (50.0 / 162) : size;
        const double hh = p.power == Rocket ? 25 : size;
        if (__builtin_fabs(x - (p.x + p.width / 2)) < halfWidth + hw &&
            __builtin_fabs(y - (p.y - hh - 2)) < halfHeight + hh) {
            if (p.power == Insurance) insurance = b.insuranceMs;
            else fly(p.power);
            p.power = None;
            break;
        }
    }

    if (boost != None) {
        const double goal = boost == Heli ? b.heliScore : boost == Jet ? b.jetScore :
                            boost == Wings ? b.wingScore : b.rocketScore;
        if (score - boostStart >= goal) {
            boost = None;
            vy = b.jump * .35;
            const double py = y + halfHeight + amplitudeGap;
            if (count < capacity)
                platforms[count++] = {0, py, W, 0, 0, py, 0, Safety, None, 0, false, false};
        } else {
            vy = boost == Heli ? b.heliVy : boost == Jet ? b.jetVy :
                 boost == Wings ? b.wingVy : b.rocketVy;
        }
    } else vy += b.gravity;

    const double prevFeet = y + halfHeight;
    y += vy;
    if (boost == None && vy > 0) {
        for (int i = 0; i < count; ++i) {
            auto& p = platforms[i];
            if (p.falling || x + halfWidth + pad <= p.x || x - halfWidth - pad >= p.x + p.width)
                continue;
            if (prevFeet <= p.y + slack && y + halfHeight >= p.y) {
                y = p.y - halfHeight;
                vy = b.jump * (p.spring ? b.spring : 1);
                if (p.type == Fragile && ++p.hits >= b.fragileHits) {
                    p.falling = true;
                    p.fallVy = 1.2;
                    p.power = None;
                }
                break;
            }
        }
    }

    if (y < scroll) {
        const double dy = scroll - y;
        y = scroll;
        score += dy;
        top += dy;
        int write = 0;
        for (int i = 0; i < count; ++i) {
            auto& p = platforms[i];
            p.y += dy;
            p.anchor += dy;
            if ((p.type == Mover ? p.anchor - b.moverAmplitude : p.y) < H + height)
                platforms[write++] = p;
        }
        count = write;
        while (top > 0) spawn();
    }
    over = y > H + 2 * halfHeight && boost != Wings && insurance <= 0;
}
}

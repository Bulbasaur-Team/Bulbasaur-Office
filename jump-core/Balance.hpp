// Generated from balance.json by compile.sh
#pragma once
namespace jump {
struct Balance {
    double gravity = 0.4;
    double jump = -12;
    double spring = 1.6;
    double move = 5.2;
    double minGap = 70;
    double maxGap = 120;
    double beltChance = 0.22;
    double beltSpeed = 1.5;
    double fragileChance = 0.05;
    double fragileHits = 2;
    double moverChance = 0.05;
    double springChance = 0.14;
    double moverAmplitude = 26;
    double moverPeriod = 1.7;
    double heliChance = 0.008;
    double jetChance = 0.005;
    double rocketChance = 0.0025;
    double insuranceChance = 0.005;
    double heliScore = 3000;
    double jetScore = 5000;
    double rocketScore = 10000;
    double wingScore = 1000;
    double heliVy = -7.5;
    double jetVy = -10.5;
    double rocketVy = -21;
    double wingVy = -7;
    double insuranceMs = 25000;
    double speedMin = 0.75;
    double speedMax = 1.25;
    double speedFactor = 1.12;
    double speedStep = 0.1;
    double speedStepMs = 60000;
};
}

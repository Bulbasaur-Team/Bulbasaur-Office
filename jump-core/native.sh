set -eu
clang++ -std=c++17 -O2 -ffp-contract=off -Wall -Wextra Jump.cpp native.cpp -o .build/native
.build/native < .build/expected.txt

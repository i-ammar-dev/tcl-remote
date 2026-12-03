#!/bin/sh
# Compiles the pure-Java protocol core and tests it against a mock TV. Needs only a JDK.
set -e
cd "$(dirname "$0")"; OUT=$(mktemp -d)
javac -d "$OUT" src/core/*.java test/*.java
java -cp "$OUT" CoreTest
java -cp "$OUT" HidTest

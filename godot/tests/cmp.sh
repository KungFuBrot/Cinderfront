#!/bin/bash
# cmp.sh <arguments of trace>: first line on which original and C# differ
a=$(mktemp) b=$(mktemp)
node trace.mjs "$@" 2>$a.e > $a & dotnet bin/Release/net10.0/tests.dll trace "$@" 2>$b.e | tr -d '\r' > $b; wait
n=$(wc -l < $a); d=$(cmp $a $b 2>&1 | sed 's/.*line //')
if cmp -s $a $b; then echo "SAME  $* | $n lines | $(cat $a.e) | $(tail -1 $b.e) | $(tail -1 $a | cut -c1-60)"; else echo "DIFF  $* at line $d"; diff $a $b | head -${HEAD:-4} | cut -c1-230; grep -v "ms/tick" $a.e $b.e | head -5; fi
rm -f $a $b $a.e $b.e

#!/bin/sh

echo "Clearing pastes..."

curl -fsS "http://api:3000/internalapi/pastes/clear-old"

echo "Done clearing"
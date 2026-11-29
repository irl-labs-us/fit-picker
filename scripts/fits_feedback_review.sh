#!/bin/sh
set -eu
# Intake must summarize the issue before writing JSONL. These checks cover field names.
for field in measurement measurements size sizes height weight waist bust underbust hips inseam \
    photo photos image images signed_url media_url avatar_url storage_url address latitude longitude \
    coordinates gps precise_location exact_location routine routines itinerary schedule \
    transcript conversation conversations messages; do
    set -- "$@" --extra-forbidden-fragment "$field"
done
exec python3 "$(dirname "$0")/build_weekly_feedback_review.py" "$@" --pseudonym-namespace fit-picker

# Manual checks before recording the Loom

- [ ] `npm run verify` is green (live evals SKIPPED without a key, PASS with one)
- [ ] Microphone permission denial shows a recoverable error
- [ ] Token failure (bad key) shows a recoverable error
- [ ] Start conversation, ask about Doctor self-saves, land on Slide 5
- [ ] Interrupt mid-sentence; playback stops
- [ ] Change the Doctor rule; Slide 6 updates
- [ ] Download PDF from the button and by voice
- [ ] Diagnostics drawer shows latency / last tool
- [ ] Download trace JSON
- [ ] Manual previous/next still work if voice is off

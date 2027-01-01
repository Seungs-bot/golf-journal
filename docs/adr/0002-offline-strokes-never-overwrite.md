# Late offline strokes fill gaps but never overwrite

A Scorecard has one Recorder at a time, but a previous Recorder who was offline may still hold unsent strokes after someone takes over. When those arrive, they fill only the holes the current Recorder has not entered. Where both have the same hole, the current Recorder's version stays and the app shows them the difference. We chose this over "latest write wins", which could silently lose strokes.

The same holds when one Recorder uses two phones: a hole recorded offline does not replace one that the other phone saved meanwhile.

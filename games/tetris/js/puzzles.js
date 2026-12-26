export const TUTORIAL = [
  { id: 't1', tut: true, ch: 0, goal: { type: 'panes', n: 1 }, board: ['1111...'], pieces: [{ shape: 'rod', a: 1 }], sol: [[0, 4, 0]] },
  { id: 't2', tut: true, ch: 0, goal: { type: 'panes', n: 1 }, board: ['33.3333', '22.2222'], pieces: [{ shape: 'rod', a: 2 }], sol: [[1, 1, 0]] },
  { id: 't3', tut: true, ch: 1, goal: { type: 'panes', n: 1 }, board: ['1.1.111'], pieces: [{ shape: 'rod', a: 1 }], sol: [[0, 1, 1]] },
  { id: 't4', tut: true, ch: 2, goal: { type: 'panes', n: 1 }, board: ['.2...3.', '111..11'], pieces: [{ shape: 'duo', a: 6 }], sol: [[0, 3, 0]] },
];
// Thirty designed puzzles. `sol` is one solution ([turns, column, pour]); the tests
// play every one of them in the real game.
// Thirty designed puzzles. `sol` is one solution ([turns, column, pour]); the tests
// play every one of them in the real game.
export const PUZZLES = [
  {"id":"1-1","ch":0,"n":1,"goal":{"type":"empty"},"board":["2.1...2","2211.22"],"pieces":[{"shape":"rod","a":2},{"shape":"corner","a":2}],"sol":[[0,0,0],[0,3,0]]},
  {"id":"1-2","ch":0,"n":2,"goal":{"type":"chain","n":2},"board":["....2..",".1.2221","1111222"],"pieces":[{"shape":"corner","a":1},{"shape":"corner","a":2}],"sol":[[0,4,0],[2,0,0]]},
  {"id":"1-3","ch":0,"n":3,"goal":{"type":"chain","n":2},"board":["1..2221","1..1111","2222221"],"pieces":[{"shape":"duo","a":2},{"shape":"duo","a":1}],"sol":[[0,5,0],[0,1,0]]},
  {"id":"1-4","ch":0,"n":4,"goal":{"type":"panes","n":2},"board":[".....22","2.33.33","2222211"],"pieces":[{"shape":"corner","a":2},{"shape":"flag","a":2},{"shape":"arch","a":2}],"sol":[[0,2,0],[1,0,0],[0,4,0]]},
  {"id":"1-5","ch":0,"n":5,"goal":{"type":"panes","n":2},"board":["1.2..1.","1.22.2.","1111122","2212222"],"pieces":[{"shape":"rod","a":1},{"shape":"duo","a":1},{"shape":"rod","a":2}],"sol":[[1,3,0],[0,5,0],[0,0,0]]},
  {"id":"1-6","ch":0,"n":6,"goal":{"type":"empty"},"board":["111...2","222...1","2222212","1112221"],"pieces":[{"shape":"duo","a":1},{"shape":"arch","a":1},{"shape":"duo","a":2}],"sol":[[0,0,0],[0,3,0],[0,5,0]]},
  {"id":"2-1","ch":1,"n":1,"goal":{"type":"empty"},"board":["...111.",".1.233.","1331111"],"pieces":[{"shape":"corner","a":1},{"shape":"stairs","a":1}],"sol":[[2,0,1],[2,4,1]]},
  {"id":"2-2","ch":1,"n":2,"goal":{"type":"panes","n":2},"board":[".3...3.","32.3333","1122233","3333322"],"pieces":[{"shape":"arch","a":3},{"shape":"arch","a":2,"b":3}],"sol":[[0,0,1],[1,4,0]]},
  {"id":"2-3","ch":1,"n":3,"goal":{"type":"panes","n":2},"board":["31.3.33","23.2221","1111222"],"pieces":[{"shape":"flag","a":1},{"shape":"rod","a":1},{"shape":"arch","a":2}],"sol":[[0,2,1],[0,4,0],[0,0,0]]},
  {"id":"2-4","ch":1,"n":4,"goal":{"type":"empty"},"board":[".3...3.","332..11"],"pieces":[{"shape":"arch","a":1},{"shape":"stairs","a":3,"b":1},{"shape":"flag","a":2,"b":1}],"sol":[[0,0,0],[3,1,1],[0,3,1]]},
  {"id":"2-5","ch":1,"n":5,"goal":{"type":"panes","n":2},"board":[".2.31..",".1.1113","2212222","3332222"],"pieces":[{"shape":"flag","a":1},{"shape":"flag","a":1},{"shape":"corner","a":2}],"sol":[[0,5,0],[1,0,1],[2,0,0]]},
  {"id":"2-6","ch":1,"n":6,"goal":{"type":"empty"},"board":["21.3.3.","3333313","1111232","1223122"],"pieces":[{"shape":"duo","a":3},{"shape":"rod","a":3},{"shape":"rod","a":2,"b":3},{"shape":"arch","a":1}],"sol":[[0,0,0],[0,2,1],[0,4,0],[0,4,0]]},
  {"id":"3-1","ch":2,"n":1,"goal":{"type":"panes","n":2},"board":["....21.","1.22211","3333332"],"pieces":[{"shape":"rod","a":6},{"shape":"rod","a":6},{"shape":"rod","a":3}],"sol":[[0,0,0],[0,4,0],[0,4,0]]},
  {"id":"3-2","ch":2,"n":2,"goal":{"type":"panes","n":3},"board":["33.333.","222222.","3363332"],"pieces":[{"shape":"stairs","a":3},{"shape":"rod","a":6},{"shape":"elbow","a":6}],"sol":[[2,4,1],[0,0,1],[2,5,1]]},
  {"id":"3-3","ch":2,"n":3,"goal":{"type":"chain","n":2},"board":["1.....3","2.31116","2233363","1111131"],"pieces":[{"shape":"arch","a":2},{"shape":"flag","a":1},{"shape":"elbow","a":6}],"sol":[[0,4,1],[3,3,1],[0,1,0]]},
  {"id":"3-4","ch":2,"n":4,"goal":{"type":"empty"},"board":["....11.","63..23."],"pieces":[{"shape":"rod","a":2},{"shape":"duo","a":6},{"shape":"rod","a":3,"b":1},{"shape":"corner","a":2}],"sol":[[0,0,0],[0,5,0],[0,0,0],[0,3,1]]},
  {"id":"3-5","ch":2,"n":5,"goal":{"type":"panes","n":2},"board":["33..3..","13.313.","1111333"],"pieces":[{"shape":"corner","a":1},{"shape":"rod","a":6},{"shape":"duo","a":6},{"shape":"duo","a":6}],"sol":[[0,0,1],[0,3,0],[0,5,0],[1,2,0]]},
  {"id":"3-6","ch":2,"n":6,"goal":{"type":"chain","n":2},"board":["36.22..","33333..","3332222","1222333"],"pieces":[{"shape":"stairs","a":2},{"shape":"elbow","a":2},{"shape":"duo","a":2},{"shape":"duo","a":3}],"sol":[[0,0,0],[0,0,0],[0,0,0],[0,5,0]]},
  {"id":"4-1","ch":3,"n":1,"goal":{"type":"frost"},"board":["...3...","..117.2"],"pieces":[{"shape":"rod","a":6},{"shape":"rod","a":6}],"sol":[[0,0,0],[0,4,0]]},
  {"id":"4-2","ch":3,"n":2,"goal":{"type":"empty"},"board":["33..2..","33.22.3"],"pieces":[{"shape":"rod","a":6},{"shape":"stairs","a":3}],"sol":[[0,1,0],[0,4,0]]},
  {"id":"4-3","ch":3,"n":3,"goal":{"type":"frost"},"board":["3......","2..77..","2222333","2233333"],"pieces":[{"shape":"arch","a":1,"b":2},{"shape":"rod","a":6},{"shape":"corner","a":3}],"sol":[[1,4,0],[0,1,0],[0,4,1]]},
  {"id":"4-4","ch":3,"n":4,"goal":{"type":"empty"},"board":[".1...1.","33..22.","2222227","3337171"],"pieces":[{"shape":"rod","a":3},{"shape":"arch","a":1},{"shape":"rod","a":3},{"shape":"corner","a":2}],"sol":[[0,0,0],[0,1,1],[0,3,0],[2,4,1]]},
  {"id":"4-5","ch":3,"n":5,"goal":{"type":"frost"},"board":["2...2.1","33.7733","3222223"],"pieces":[{"shape":"duo","a":6},{"shape":"arch","a":1},{"shape":"duo","a":3},{"shape":"flag","a":3}],"sol":[[0,0,0],[0,0,1],[0,2,1],[1,3,1]]},
  {"id":"4-6","ch":3,"n":6,"goal":{"type":"empty"},"board":["....3..","3..172.","7333313","2333371"],"pieces":[{"shape":"elbow","a":6},{"shape":"rod","a":6},{"shape":"rod","a":6},{"shape":"rod","a":6}],"sol":[[0,0,1],[0,1,0],[0,4,0],[0,1,0]]},
  {"id":"5-1","ch":4,"n":1,"goal":{"type":"empty"},"board":["822.11.","333.33."],"pieces":[{"shape":"duo","a":6},{"shape":"duo","a":3}],"sol":[[1,3,0],[1,6,0]]},
  {"id":"5-2","ch":4,"n":2,"goal":{"type":"panes","n":2},"board":["12311.2","11122.1","2222232","1111811"],"pieces":[{"shape":"duo","a":6},{"shape":"arch","a":1}],"sol":[[1,5,0],[0,3,0]]},
  {"id":"5-3","ch":4,"n":3,"goal":{"type":"panes","n":2},"board":["82...3.","8333.22","3311333","1112233"],"pieces":[{"shape":"elbow","a":6},{"shape":"rod","a":6}],"sol":[[0,3,1],[0,4,0]]},
  {"id":"5-4","ch":4,"n":4,"goal":{"type":"empty"},"board":["....8..","....8..",".....22",".111111","1822222"],"pieces":[{"shape":"elbow","a":2},{"shape":"arch","a":2,"b":1},{"shape":"rod","a":1},{"shape":"corner","a":1,"b":2}],"sol":[[0,0,0],[0,1,1],[0,0,0],[0,3,1]]},
  {"id":"5-5","ch":4,"n":5,"goal":{"type":"panes","n":2},"board":["8......","3....13","33..122","2223323","3333332"],"pieces":[{"shape":"rod","a":6},{"shape":"rod","a":1},{"shape":"duo","a":2},{"shape":"duo","a":6}],"sol":[[0,0,0],[0,4,0],[0,5,0],[0,3,0]]},
  {"id":"5-6","ch":4,"n":6,"goal":{"type":"chain","n":2},"board":["8......",".....8.","11.1111","3332211"],"pieces":[{"shape":"rod","a":3},{"shape":"duo","a":1},{"shape":"elbow","a":6},{"shape":"arch","a":3}],"sol":[[0,0,0],[0,2,1],[2,2,1],[0,4,0]]},
];

// GERADO: posições e soluções dos exercícios do currículo (Fase H). Cada linha: [FEN, solução em SAN (os lances do aluno são os de índice par), tema].
// Posições criadas por partidas de treino e conferidas com Stockfish (lance único e claro) e chess.js; veja curriculo.test.ts.

export type RawEx = [fen: string, solucao: string, tema: string];

export const EX_DATA: Record<string, { demo: RawEx; ex: RawEx[] }> = {
  "n1-mate1": {
    demo: ["4Q3/7k/8/4B2p/p1b3P1/P3P3/7R/R5K1 w - - 0 42","Rxh5#","mate1"],
    ex: [
      ["8/5Q2/1p1pr2p/3k4/4pP2/pP2P3/6KP/2R5 w - - 0 43","Qb7#","mate1"],
      ["6rk/1P2R2n/8/p2n1B1R/P2p2p1/8/1P1K4/8 w - - 1 43","Rhxh7#","mate1"],
      ["2Q5/p5Rp/3k1p2/2p5/2qp1P1P/2B5/1P3K2/q7 w - - 4 38","Qd7#","mate1"],
      ["3R4/5p1k/2p2P1p/6pP/4P3/p4Q1R/4K1P1/q7 w - - 2 44","Qf5#","mate1"],
      ["2Q2rk1/pP5p/P5pP/4p3/8/2P5/6P1/5RKR w - - 4 33","Qxf8#","mate1"],
      ["8/p1k5/8/2N4p/4Q2p/P2R1Pr1/1PP5/5RBK w - - 1 34","Qb7#","mate1"],
    ],
  },
  "n1-solta": {
    demo: ["2Qr2k1/6p1/8/1P5P/p7/P7/5PP1/K7 w - - 4 46","Qxd8+","pecaSolta"],
    ex: [
      ["4R3/5k1p/2p5/2P4P/1p2n3/p7/2P5/2K5 w - - 0 45","Rxe4","pecaSolta"],
      ["5r1k/p1Q5/3r3p/8/1P5P/PK6/2P5/8 w - - 4 46","Qxd6","pecaSolta"],
      ["4k3/8/5p2/2Rnp3/1P5p/r6P/3N1K2/8 w - - 0 46","Rxd5","pecaSolta"],
      ["3r3k/3b1B2/8/4Pp2/2B5/4P3/1p3K2/3R3r w - - 0 45","Rxh1+","pecaSolta"],
      ["3nk3/p1R5/5Bp1/8/2P2P2/5K1p/4rP2/8 w - - 0 45","Kxe2","pecaSolta"],
      ["1Q6/p3pk1p/8/3P4/3P3b/8/PP2P1K1/5r2 w - - 0 36","Kxf1","pecaSolta"],
    ],
  },
  "n1-troca": {
    demo: ["3r3k/pbp2B1p/6qp/1p6/8/6Q1/PP3PPP/5RK1 w - - 0 23","Bxg6","trocaBoa"],
    ex: [
      ["r5k1/2ppnq2/3P1p1R/4p3/p3P1P1/2PQ4/5P2/2B2K2 w - - 1 32","dxe7","trocaBoa"],
      ["1r3r2/4B2k/3p3p/pbpP1q2/3b4/P7/1P1Q2RP/5R1K w - - 0 30","Rxf5","trocaBoa"],
      ["1k1r4/1pb5/8/p2bP1Pr/P1p1P1p1/R5B1/1P4B1/4R1K1 w - - 0 33","exd5","trocaBoa"],
      ["2r5/p3k3/1p2n1p1/7B/3pp2p/4n3/PP3PPP/3RR1K1 w - - 0 33","fxe3","trocaBoa"],
      ["2r4k/1r2n1p1/pq3b1p/4p2B/1P6/3PB1P1/P3Q2P/5R1K w - - 0 36","Bxb6","trocaBoa"],
      ["4k2B/4pp1p/2n5/1pp2p2/p3q3/P4N2/1P3PKP/1R1QR3 w - - 0 25","Rxe4","trocaBoa"],
    ],
  },
  "n2-garfo": {
    demo: ["3r4/1b2npk1/p3p1pp/1p6/3P3N/6PP/PP2BP2/2R3K1 w - - 2 27","Rc7","garfo"],
    ex: [
      ["2r3k1/1q3ppb/4p2p/3n4/2Np1P2/PP1P2P1/3QB2P/R5K1 w - - 5 31","Nd6","garfo"],
      ["r3kbr1/4n2p/b4Qp1/p1p1NqB1/3p4/8/PP3PPP/R3R1K1 w q - 2 22","Qd6","garfo"],
      ["r1b1kbnr/p5p1/2pp3p/4NP2/p7/2P5/PP1N1PPP/R1B2RK1 w kq - 0 15","Ng6","garfo"],
      ["4qnrk/r5p1/1pb1pP1p/p1ppP1N1/P6Q/1P2P3/1BP2RBP/6K1 w - - 3 30","f7","garfo"],
      ["2bqr1k1/r5b1/2p1P3/1p1p1Np1/p1n3Bp/P1PQ3P/1P2RPPB/4R1K1 w - - 3 30","e7","garfo"],
      ["r2q1rk1/6pp/b1nNp3/p1Ppnp2/1P6/P3P1P1/2PB2BP/R2Q1RK1 w - - 2 17","b5","garfo"],
    ],
  },
  "n2-mate2": {
    demo: ["1k3r2/p2Q2pp/2p3q1/4P3/4R3/2P5/PPN3pb/K2R4 w - - 2 34","Rb4+ Ka8 Qb7#","mate2"],
    ex: [
      ["2rrk3/3n1p1p/1p1Q4/p7/P1p1p3/4P1R1/1P3P1q/2KR4 w - - 4 30","Rg8+ Nf8 Rxf8#","mate2"],
      ["r4b1r/1pN3p1/p2q2k1/P2n4/n2p2P1/1QP5/1P4P1/2B1KR2 w - - 5 23","Qc2+ d3 Qxd3#","mate2"],
      ["2rkr3/6pp/1p3p2/pB1p4/3N2b1/Q5P1/1PP2P1P/R1K2R2 w - - 5 29","Qd6+ Bd7 Qxd7#","mate2"],
      ["r1k1r3/6Q1/1pP1p1p1/p2qN3/3P1B1p/7P/1P3PP1/R4RK1 w - - 0 30","Qb7+ Kd8 Nf7#","mate2"],
      ["r1q2rk1/1pp2ppp/4b3/p3P1N1/1nP1N3/8/PPQ2PPP/R4RK1 w - - 1 15","Nf6+ gxf6 Qxh7#","mate2"],
      ["1r1q1r2/2N1k1p1/p6p/5p2/1b1Q4/4K1PN/P3PP1P/2R5 w - - 1 25","Qe5+ Kd7 Qe6#","mate2"],
    ],
  },
  "n2-xeque": {
    demo: ["8/3r2pk/8/1P5P/p7/P1Q5/5PP1/K7 w - - 0 44","Qc2+","xeque"],
    ex: [
      ["5r2/p5k1/3r3p/8/1PQ4P/PK6/2P5/8 w - - 2 45","Qc7+","xeque"],
      ["6k1/3r2p1/8/1P5P/p7/P7/2Q2PP1/K7 w - - 2 45","Qc8+","xeque"],
      ["8/8/3krQ2/pp6/1P3P2/3P4/P1N2K1P/8 w - - 2 44","Qd8+","xeque"],
      ["1r6/8/ppB5/6k1/5nPp/4R3/PP5P/5RK1 w - - 1 40","Re5+","xeque"],
      ["4k3/1P6/7p/1r3pp1/8/R2PP1P1/P5BP/3K3R w - - 1 39","Bc6+","xeque"],
      ["8/3rk3/pP4p1/3Q1b1p/P7/3p2P1/3N1b1K/1R5B w - - 1 44","Qe5+","xeque"],
    ],
  },
  "n3-dupla": {
    demo: ["4k3/5pr1/1pPp3p/p3p1p1/8/1P3PP1/4P1KP/2R5 w - - 0 31","c7","dupla"],
    ex: [
      ["1Q6/2r2p1k/3p2p1/q2P2Bp/2p4P/2P2RP1/5PK1/b7 w - - 8 41","Bf6","dupla"],
      ["3r1k2/5p2/2p2P1P/2P1q3/pp1pN1P1/P2Q4/1P4B1/6K1 w - - 0 37","h7","dupla"],
      ["3r1rk1/2pn1ppp/p7/3R4/Np5P/8/PPP2PP1/2K1R3 w - - 1 21","Red1","dupla"],
      ["6rk/pp2p2p/3q1r1b/3pN3/3PPB2/4Q3/PP2PK2/3R1R2 w - - 3 25","Ke1","dupla"],
      ["r2r2k1/p4pp1/1p2p2p/2p1N2n/6P1/8/PPP2PbP/R1B1KR2 w Q - 3 18","Rg1","dupla"],
      ["r1b1k3/1pp2pp1/2q4r/2PpP1b1/p2P1PP1/Q1N4p/P1K1B2P/4R3 w q - 0 27","Bb5","dupla"],
    ],
  },
  "n3-peoes": {
    demo: ["8/8/8/7P/7k/5K2/8/8 w - - 0 1","h6","finalPeoes"],
    ex: [
      ["8/8/6P1/6k1/2K5/8/8/8 w - - 0 1","g7","finalPeoes"],
      ["8/P3K3/k7/8/8/8/8/8 w - - 0 1","a8=Q+","finalPeoes"],
      ["8/1k1P4/8/8/8/3K4/8/8 w - - 0 1","d8=Q","finalPeoes"],
      ["8/8/1P6/2k5/8/8/2K5/8 w - - 0 1","b7","finalPeoes"],
      ["8/4K3/8/8/k1P5/8/8/8 b - - 0 1","Kb4","finalPeoes"],
      ["1k6/8/3P4/8/4K3/8/8/8 b - - 0 1","Kc8","finalPeoes"],
    ],
  },
  "n3-abertura": {
    demo: ["rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5","Nxe5","abertura"],
    ex: [
      ["r1b1kbnr/pppp1ppp/2n5/4P3/8/5N2/PqPBPPPP/RN1QKB1R w KQkq - 0 6","Nc3","abertura"],
      ["r1bqkbnr/pppp1ppp/8/4N3/2BnP3/8/PPPP1PPP/RNBQK2R b KQkq - 0 4","Qg5","abertura"],
      ["rn1q1bnr/ppp1kB1p/3p2p1/4N3/4P3/2N5/PPPP1PPP/R1BbK2R w KQ - 1 7","Nd5#","mate1"],
      ["r1bqkb1r/pppn1ppp/5n2/3N2B1/3P4/8/PP2PPPP/R2QKBNR b KQkq - 0 6","Nxd5","abertura"],
      ["rnbqk1nr/ppp2ppp/8/4P3/1BP5/8/PP2KpPP/RN1Q1BNR b kq - 1 7","fxg1=N+","abertura"],
      ["r1bqkb1r/pp1npppp/2p2n2/8/3PN3/8/PPP1QPPP/R1B1KBNR w KQkq - 3 6","Nd6#","mate1"],
      ["r1b1kbnr/pppp1Npp/8/8/3nq3/8/PPPPBP1P/RNBQKR2 b Qkq - 1 7","Nf3#","mate1"],
    ],
  },
  "n4-torre": {
    demo: ["8/K7/4k3/8/8/8/2Rp4/8 w - - 0 1","Rxd2","finalTorre"],
    ex: [
      ["8/8/2R5/k4K2/8/8/3p4/8 w - - 0 1","Rd6","finalTorre"],
      ["8/5p2/4k3/3R4/5K2/8/8/8 b - - 0 1","Kxd5","finalTorre"],
      ["8/8/8/8/8/3k3p/4R3/6K1 b - - 0 1","Kxe2","finalTorre"],
      ["1K6/8/8/8/5p2/8/4k3/5R2 w - - 0 1","Rxf4","finalTorre"],
      ["8/8/3p2k1/5R2/8/8/8/K7 b - - 0 1","Kxf5","finalTorre"],
      ["8/8/8/k7/8/7K/2p3R1/8 w - - 0 1","Rxc2","finalTorre"],
    ],
  },
  "n4-sacrificio": {
    demo: ["1r1q2kr/1PR4p/p5pb/3p4/1Q3p2/1BPp1P1P/1P4bB/3N1RK1 w - - 1 30","Qc5","sacrificio"],
    ex: [
      ["1r2k2r/2q2pbp/2Pp1np1/p4b2/QnN1p3/4B1P1/PP2PPBP/2R1K1NR w Kk - 0 16","Nxd6+","sacrificio"],
      ["r2qkb1r/1p2pp1p/pnp1b1p1/3P4/2p2BP1/P1N2N1P/1P2PP2/R2QKB1R w KQkq - 1 13","dxe6","sacrificio"],
      ["rnbqk2r/p3ppbp/1p4pn/2p1p3/3P1P2/2N2B2/PPP3PP/R1BQK1NR w KQkq - 0 8","dxe5","sacrificio"],
      ["r1bk1b1r/pp2pp1p/n2p2p1/qBpP4/P3n2P/5N2/1PPN1PP1/R1BQK2R w KQ - 1 9","O-O","sacrificio"],
      ["8/1r3pk1/N1p4p/1p2Pb2/p2R1p1P/P1Pn4/5PPK/4R3 w - - 2 43","Rxd3","sacrificio"],
      ["2r5/1Q1b2r1/p1nN2kp/2B5/1P4B1/6P1/P2nPP1P/1R3RK1 w - - 1 28","Bxd7","sacrificio"],
    ],
  },
  "n4-posicional": {
    demo: ["2r3k1/p4pbp/1p4p1/8/2P3n1/P4N2/2bB1PP1/R3R1K1 w - - 6 32","Rac1","posicional"],
    ex: [
      ["r1b4r/2q1k1b1/pp5p/2N1p1p1/P4p2/1PP2B1P/2Q2PP1/4R1K1 w - - 0 25","Qg6","posicional"],
      ["r2q2kr/4pp1p/B1p3p1/P2n4/p2P4/P6P/3N1Pb1/2RQR1K1 w - - 0 23","Bb7","posicional"],
      ["3kr3/r1pb2pp/1pn5/3BPp2/p2p1N1P/P3P1BR/1P3P2/4K3 w - - 1 29","e6","posicional"],
      ["r2n1rk1/1b2q1pp/p3p1n1/P3P3/5P2/1R1B3Q/2PB2PP/5RK1 w - - 1 27","Bb4","posicional"],
      ["r7/p2q1k2/1p2n1p1/5n1r/3pp2p/Q3B3/PP3PPP/2R1RBK1 w - - 0 29","Bd2","posicional"],
      ["4r1k1/p4p2/1p4p1/2p4p/n1P1PBbP/q4NP1/1bQ1BPK1/5R2 w - - 0 28","Ng5","posicional"],
    ],
  },
  "n5-mate3": {
    demo: ["8/8/p6r/2p4q/PkP1Bp2/5Q1P/8/3R1K2 w - - 0 43","Rb1+ Kxa4 Bc2+ Ka5 Qc3#","mate3"],
    ex: [
      ["1Q2r1k1/8/8/p3B2p/2b3P1/P3P3/5R2/R5K1 w - - 1 40","Qxe8+ Kh7 Qh8+ Kg6 Qxh5#","mate3"],
      ["8/1p3Ppk/p1nQ4/4P1Pp/2r4P/P1N3R1/1Pb4K/5R2 w - - 1 44","g6+ Kh6 Qd2+ Rf4 Qxf4#","mate3"],
      ["1r1q3r/3pk1bp/pp4p1/2PPpnN1/8/1Q5P/P2B1PP1/2R1KB1R w K - 0 23","d6+ Nxd6 cxd6+ Kxd6 Bb4#","mate3"],
      ["r1b1kbnr/1Qp1ppp1/p6p/4B3/3P4/8/PPP1NPPP/R3K2R w KQ - 1 15","Qc6+ Bd7 Qxa8+ Bc8 Qxc8#","mate3"],
      ["r1k3nr/pp2bNpp/2b1p3/8/3p1B2/1Q1B1P1P/PP3PP1/R3K2R w KQ - 5 22","Qxe6+ Bd7 Rc1+ Bc5 Rxc5#","mate3"],
      ["2rr4/3nkp1p/1p6/p7/P1pQp3/4P1R1/1P3P1q/2KR4 w - - 2 29","Qd6+ Ke8 Rg8+ Nf8 Rxf8#","mate3"],
    ],
  },
  "n5-ataque": {
    demo: ["2k1r3/rp2B3/p2P2p1/2b2b1p/2P5/PQ1p2P1/3N2K1/1R5B w - - 5 38","d7+","xeque"],
    ex: [
      ["4k2r/1q1b1ppp/2N1p3/1p1pP3/5BP1/3Q3P/1rP1NP2/4R1K1 w k - 1 24","Qa3","sacrificio"],
      ["1r3k1r/2R4p/pP3qpb/3p4/Q3bp2/1BPp3P/1P3PPB/3N1RK1 w - - 2 27","Qb4+","xeque"],
      ["1r5r/2pbq1pp/p1kb1p2/1p2pP2/PP1PP3/1QP2R2/6PP/R1B4K w - - 0 22","Qd5+","xeque"],
      ["1r2r3/2pbq1pp/p1kb1p2/1p2pP2/PP1PP3/1QPR4/6PP/R1B4K w - - 2 23","Qd5+","xeque"],
      ["r1b1kr2/p1pn1q1N/4p1Qp/1p2Pp2/2p5/2P3PB/P3PP1P/3RK2R w Kq - 2 18","Nxf8","sacrificio"],
      ["r1br2k1/5ppp/3pnq2/p1B1p3/P3Pn1P/2QB1NP1/2N2P1K/R2R4 w - - 1 25","Bb6","sacrificio"],
    ],
  },
  "n5-defesa": {
    demo: ["r4k2/2p2pp1/3b3p/p2P4/1B1Pq3/pP6/NRB2PPP/6K1 w - - 0 28","Bxe4","defesa"],
    ex: [
      ["Qnb4r/p1k1q1bp/1p6/4Np2/B2P1p2/5P1P/PPP4P/R5K1 w - - 1 21","Qxb8+","defesa"],
      ["3r1rk1/1p2bpp1/p1b1p2p/8/2QNPnP1/1p1BBP1P/qP3K2/2R2R2 w - - 1 29","Bxf4","defesa"],
      ["r2qk2r/ppp1b1pp/2Pp1n2/1Q3b2/2B5/2P5/PP3PpP/RNB1K2R w KQkq - 0 11","Rg1","defesa"],
      ["3r2k1/5pp1/7p/2Pb4/7r/1P3B2/P4P2/R1B3K1 w - - 1 31","Bxd5","defesa"],
      ["2rk1q2/pQp2p2/1pb2n1r/3pNp2/3P3p/4PP2/P5PP/2R3K1 w - - 0 28","Nxc6+","defesa"],
      ["rnb1qbnr/pp1k2p1/2pBp1Qp/5p2/3P4/2N1pP2/PPP3PP/3RKBNR w K - 4 11","Qxe8+","defesa"],
    ],
  },
  "n6-morphy": {
    demo: ["1r2k1r1/pbp1np1p/1b3P2/5B2/8/B1P2q2/P4PPP/3R2K1 w - - 2 23","Bd7+","mestre"],
    ex: [
      ["r1bk3r/p2p1pNp/n2B1n2/1p1NP2P/6P1/3P4/P1P1K3/q5b1 w - - 0 23","Be7#","mestre"],
      ["1n2kb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 w k - 0 17","Rd8#","mestre"],
      ["rn1q1bnr/ppp1kB1p/3p2p1/4N3/4P3/2N5/PPPP1PPP/R1BbK2R w KQ - 1 7","Nd5#","mestre"],
      ["1r3kr1/pbpBnp1p/1b3P2/8/8/B1P2q2/P4PPP/3R2K1 w - - 4 24","Bxe7#","mestre"],
      ["rn1qkbnr/ppp2p1p/3p2p1/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 6","Bxf7+","mestre"],
      ["r1b1k1nr/p2p1ppp/n2B4/1p1NPN1P/6P1/3P1Q2/P1P1K3/q5b1 w kq - 2 21","Nxg7+","mestre"],
    ],
  },
  "n6-capablanca": {
    demo: ["r1bq1rk1/2p1bppp/p7/1p1nn3/8/1BP5/PP1P1PPP/RNBQR1K1 w - - 0 11","Rxe5","mestre"],
    ex: [
      ["r1bqk2r/2ppbppp/p1n2n2/1p2p3/B3P3/5N2/PPPP1PPP/RNBQR1K1 w kq - 0 7","Bb3","mestre"],
      ["r1b2rk1/5ppp/p1pb4/1p1n4/7q/1BPP4/PP3PPP/RNBQR1K1 w - - 3 14","g3","mestre"],
      ["5rk1/p4ppp/2p5/3pn3/8/Pr2N1P1/1PR1PP1P/2R3K1 w - - 6 26","Nf5","posicional"],
      ["1rb1r1k1/pp3p1p/1n1p2p1/8/4P3/PNQB4/1PP2P1q/2KR2R1 w - - 2 19","Qd2","posicional"],
      ["r3k2r/pp1bq1p1/2pb4/7p/3PB3/5Q1P/PP3PP1/R1B1K2R w KQkq - 1 15","O-O","posicional"],
      ["r3k2r/1p5p/1qpbb1p1/4Np2/3P4/P3PBP1/1pP1QP1P/1R2K2R w Kkq - 2 19","Nc4","posicional"],
    ],
  },
  "n6-alekhine-tal": {
    demo: ["rnbqk1nr/pp3ppp/4p3/2ppP3/3P4/P1b5/1PP2PPP/R1BQKBNR w KQkq - 0 6","bxc3","mestre"],
    ex: [
      ["r1bk4/ppp2qpr/5nNp/n2P1p2/Q3p3/B1P3P1/P3PPBP/R4RK1 w - - 3 17","Be7+","sacrificio"],
      ["r6r/p6k/4Bnpp/1p3Q2/2b2p2/2b2K2/P5PP/2BR4 w - - 0 30","Qxf4","sacrificio"],
      ["r3r1k1/1p2qNp1/2p2n1p/pQ6/P3p3/P1P4P/3P1PP1/R1B2RK1 w - - 1 21","Nxh6+","sacrificio"],
      ["3rk2r/4bpp1/bppq3p/p2BQ3/7P/PP2B1P1/4PP2/3RK1NR w Kk - 1 19","Bxf7+","sacrificio"],
      ["r1b1k2r/1pqnbpp1/2p1p2p/p6n/2PP4/P2B1N1P/1PQB1PP1/RN2R1K1 w kq - 6 16","Rxe6","sacrificio"],
      ["1R6/8/3p4/P2p4/1p3p2/5P1p/1kPr1P1P/4RK2 w - - 2 42","a6","calculo"],
    ],
  },
  "n7-finais": {
    demo: ["8/8/8/7k/4N3/6K1/8/2B5 w - - 0 1","Bg5","finais"],
    ex: [
      ["6n1/6P1/N7/8/8/8/3k4/6K1 w - - 0 1","Kf2","finais"],
      ["8/3P4/1RK5/k7/8/6r1/8/8 b - - 0 1","Rc3+","finalTorre"],
      ["4K3/8/4R1r1/8/2P4P/8/2k5/8 w - - 0 1","Rxg6","finalTorre"],
      ["8/k3P2R/5K2/8/7r/8/4P3/8 b - - 0 1","Rxh7","finalTorre"],
      ["8/8/8/2k5/4K3/5p2/4P3/8 b - - 0 1","fxe2","finalPeoes"],
      ["8/r7/8/4K3/6Q1/2k5/8/8 w - - 0 1","Qd4+","finais"],
    ],
  },
  "n7-calculo": {
    demo: ["8/8/5kpp/R6P/2P5/1P2B2P/5P2/4RK2 w - - 0 45","Bd4+ Kf7 Ra7+ Kf8 Bc5+ Kg8 Re8#","mate4"],
    ex: [
      ["8/1p4kp/4p1p1/1b1pN3/1P1P4/6PB/5QK1/2q5 w - - 1 45","Qf7+ Kh6 Qf8+ Kh5 g4+ Kg5 Nf3#","mate4"],
      ["8/p6p/3Pp2k/4Q3/8/8/PP6/5K2 w - - 4 46","d7 Kg6 d8=Q h5 Qg8+ Kh6 Qexe6#","mate4"],
      ["r1b1k2r/pppp1p2/6p1/6Rp/1q2PQ1P/2NP4/1PnBK1P1/5Bb1 w kq - 2 19","Qe5+ Kf8 Qxh8+ Ke7 Re5+ Kd6 Qf6#","mate4"],
      ["7r/4p1k1/p2pP1p1/3N4/P1P5/2R5/4RP1P/2K5 w - - 3 46","Nxe7","calculo"],
      ["8/5Nk1/p5rp/q1p2p2/2P1pP2/4P2Q/7P/3R1K2 w - - 0 39","Nxh6","calculo"],
      ["3rk3/5p1P/2p2P2/2P1q3/pp1pN1P1/P2Q4/1P4B1/6K1 w - - 1 38","h8=Q+","calculo"],
    ],
  },
  "n7-posicional": {
    demo: ["8/5pk1/1B1p1np1/pP2p3/P3P3/1rbP3P/5PBK/R7 w - - 1 45","Ra2","posicional"],
    ex: [
      ["2rk3r/2qb1p2/R4p2/3Pp2p/8/2p1PN2/Q3KPPP/3R4 w - - 0 26","Rc6","posicional"],
      ["1r2rn2/2qp1k1p/pp4pP/2pPP1B1/8/P2B4/1PQ3P1/1K6 w - - 1 32","d6","posicional"],
      ["2r1r1k1/1p1b1p1p/5qp1/p2p1P2/n3P3/PQ1B4/1PPN4/2K3RR w - - 2 27","Kb1","posicional"],
      ["1r5r/2qbk3/2pppb2/p4p2/N1QP2p1/P2NP1P1/1P1KP3/5R1R w - - 5 25","Nf4","posicional"],
      ["3b1r1k/5rp1/p2q1n1p/2pnpB2/8/2NP2P1/PPRBQ2P/5R1K w - - 4 28","Bg6","posicional"],
      ["4rrk1/pppq1pp1/7p/5bNn/P1pPP2P/2Q1BP2/1P4P1/2R1K2R w K - 3 19","Kf2","posicional"],
    ],
  },
  "n8-estudos": {
    demo: ["6Q1/4k3/6K1/8/8/8/5r2/8 w - - 0 1","Qh7+","finais"],
    ex: [
      ["8/1K6/8/4k3/6Q1/4p3/8/8 b - - 0 1","Kd5","finais"],
      ["5k2/8/4K2p/1R6/8/8/8/8 b - - 0 1","Kg7","finalTorre"],
      ["8/8/3P4/7P/8/3k4/5p2/7K w - - 0 1","Kg2","finalPeoes"],
      ["8/8/k7/3R3P/5r2/6KP/8/8 w - - 0 1","Kxf4","finalTorre"],
      ["8/p6K/1k6/2p5/8/P7/2P5/8 w - - 0 1","Kg6","finalPeoes"],
      ["8/8/8/8/8/7P/8/1K5k w - - 0 1","h4","finalPeoes"],
    ],
  },
  "n8-combinacoes": {
    demo: ["1rbqkb1r/1ppp2pp/p1n5/4N3/3Pp3/2N5/PPP2PPP/R1BQK2R w KQk - 0 9","Qh5+","calculo"],
    ex: [
      ["3k1b1r/1p2pp2/qNnp3p/p5p1/2Q5/2n1B3/P4PPP/2R1KB1R w K - 2 21","Qxc3","calculo"],
      ["3r3r/pp2qp1k/3Rb2p/1Bp1b3/4N3/1P6/P1Q4P/5RK1 w - - 0 28","Rxe6","calculo"],
      ["r1b3nr/pp1kbNpp/4p3/8/2Qp3q/5N2/PP1BPPPP/R3KB1R w KQ - 1 15","Qb5+","calculo"],
      ["r2k3r/P1p2pp1/Bp3n2/3P2Q1/p3P3/b1PP3P/P7/1R3RK1 w - - 1 28","Rxf6","calculo"],
      ["6r1/1pPb3k/r2Q1p2/4n3/3P1B1P/4P2R/1b3PPK/8 w - - 4 30","Qe7+","calculo"],
      ["2r5/4Nkb1/2qp1n1B/p1p5/1np1P3/P4NPb/1P1Q1P2/2KR3R w - - 0 26","Nxc6","calculo"],
    ],
  },
  "n8-defesa": {
    demo: ["r3q1k1/2p2pp1/p2b3p/3P4/1n1PQ3/pPN5/1RnB1PPP/3B2K1 w - - 0 25","Rxc2","defesa"],
    ex: [
      ["r1bqk2r/1ppp1ppp/p1n5/2b1p3/2P1P1n1/P2P1N2/1PQ2PPP/RNB1KB1R w KQkq - 3 8","h3","defesa"],
      ["1r6/2qb1k2/2pppb2/p4p2/N1QPPNp1/P5P1/1P1KP3/5R1r w - - 0 27","Rxh1","defesa"],
      ["rn1k3r/pb1p2pp/1p2p3/1Np2p2/2PP3q/4PPnP/PPQ2KP1/R1B2BR1 w - - 2 14","Ke1","defesa"],
      ["3r2k1/1p3pp1/5P1p/p1P5/2q1P2P/4Q3/1p4P1/1R2K2R w - - 1 32","Rxb2","defesa"],
      ["r1bqkb1r/pp1p1ppp/5n2/2p1p3/P2nP3/2N3P1/1PPPQPBP/R1B1K1NR w KQkq - 1 7","Qd1","defesa"],
      ["r3k2r/1pbnqp1p/2p1p3/p1np2p1/3P1P2/1Q2PN1P/PP2B1P1/RbB2RK1 w kq - 0 15","dxc5","defesa"],
    ],
  },
};

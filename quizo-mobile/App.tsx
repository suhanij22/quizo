import { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from "react-native";

const SERVER_IP = "172.20.22.149"; // your laptop's IP
const AVATARS = ["🦊", "🐼", "🐸", "🦄", "🐙", "🐯", "🐵", "🦉", "🐧", "🐢", "🦖", "🐝"];
const LETTERS = "ABCDEF";

type Phase = "join" | "waiting" | "question" | "result" | "ended";
type Question = { id: string; text: string; timeTaken: number; options: { id: string; text: string }[] };
type Entry = { playerId: string; username: string; score: number };
type Result = { correctOptionId: string; answered: boolean; isCorrect: boolean; points: number };

function Board({ entries, myId, limit }: { entries: Entry[]; myId: string; limit?: number }) {
  const ranked = entries.map((entry, i) => ({ ...entry, rank: i + 1 }));
  const rows = ranked.filter((e) => !limit || e.rank <= limit || e.playerId === myId);
  return (
    <>
      {rows.map((e) => (
        <View key={e.playerId} style={[s.row, e.playerId === myId && s.yellow]}>
          <Text style={s.dark}>{["🥇", "🥈", "🥉"][e.rank - 1] ?? e.rank}</Text>
          <Text style={[s.dark, s.grow]} numberOfLines={1}>
            {e.username}{e.playerId === myId ? " (you)" : ""}
          </Text>
          <Text style={s.dark}>{e.score}</Text>
        </View>
      ))}
    </>
  );
}

export default function App() {
  const [phase, setPhase] = useState<Phase>("join");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [error, setError] = useState("");
  const [myId, setMyId] = useState("");
  const [players, setPlayers] = useState<string[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const [number, setNumber] = useState({ index: 0, total: 0 });
  const [endsAt, setEndsAt] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [received, setReceived] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [board, setBoard] = useState<Entry[]>([]);
  const socketRef = useRef<WebSocket | null>(null);

  // countdown while a question is on screen
  useEffect(() => {
    if (phase !== "question") return;
    const tick = () => setTimeLeft(Math.max(0, endsAt - Date.now()));
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [phase, endsAt]);

  function leave(message = "") {
    const socket = socketRef.current;
    socketRef.current = null;
    socket?.close();
    setPhase("join");
    setPlayers([]);
    setError(message);
  }

  function join() {
    if (code.length !== 6 || !name.trim()) {
      setError("Enter the 6-digit code and your name");
      return;
    }
    setError("");
    socketRef.current?.close();
    const socket = new WebSocket(`ws://${SERVER_IP}:8080`);
    socketRef.current = socket;
    let joined = false;

    socket.onopen = () =>
      socket.send(JSON.stringify({ type: "join_session", joinCode: code, username: name.trim() }));

    socket.onmessage = (event) => {
      if (socketRef.current !== socket) return;
      const msg = JSON.parse(event.data);
      if (msg.type === "joined") {
        joined = true;
        setMyId(msg.playerId);
        setPlayers(msg.players);
        setPhase("waiting");
      } else if (msg.type === "player_joined") {
        setPlayers((old) => [...old, msg.username]);
      } else if (msg.type === "player_left") {
        setPlayers((old) => old.filter((p) => p !== msg.username));
      } else if (msg.type === "question_started") {
        setQuestion(msg.question);
        setNumber({ index: msg.index, total: msg.total });
        setEndsAt(Date.now() + msg.question.timeTaken * 1000);
        setTimeLeft(msg.question.timeTaken * 1000);
        setSelected(null);
        setReceived(false);
        setError("");
        setPhase("question");
      } else if (msg.type === "answer_received") {
        setReceived(true);
      } else if (msg.type === "question_ended") {
        setResult({ correctOptionId: msg.correctOptionId, ...msg.yourResult });
        setBoard(msg.leaderboard);
        setPhase("result");
      } else if (msg.type === "quiz_ended") {
        setBoard(msg.leaderboard);
        setPhase("ended");
      } else if (msg.type === "error") {
        if (joined) setError(msg.message);
        else leave(msg.message);
      }
    };

    socket.onclose = () => {
      if (socketRef.current === socket) leave("Connection lost.");
    };
  }

  function answer(optionId: string) {
    if (!question || selected || timeLeft <= 0) return;
    setSelected(optionId);
    socketRef.current?.send(
      JSON.stringify({ type: "submit_answer", questionId: question.id, optionId })
    );
  }

  const myRank = board.findIndex((e) => e.playerId === myId) + 1;

  return (
    <View style={s.screen}>
      <View style={s.header}>
        <Text style={s.logo}>quizo</Text>
        {phase !== "join" && (
          <Pressable style={s.leave} onPress={() => leave()}>
            <Text style={s.leaveText}>Leave</Text>
          </Pressable>
        )}
      </View>

      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {phase === "join" && (
          <>
            <Text style={s.heading}>Who goes there?</Text>
            <View style={s.card}>
              <View style={[s.circle, s.yellow]}>
                <Text style={s.face}>{avatar}</Text>
              </View>
              <Text style={s.label}>Pick your face</Text>
              <View style={s.grid}>
                {AVATARS.map((a) => (
                  <Pressable key={a} onPress={() => setAvatar(a)}
                    style={[s.avatar, avatar === a && s.yellow]}>
                    <Text style={s.emoji}>{a}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={s.label}>Game code</Text>
              <TextInput style={s.input} value={code} onChangeText={setCode}
                keyboardType="number-pad" maxLength={6} placeholder="6 digits"
                placeholderTextColor="#a8808d" />
              <Text style={s.label}>Your name</Text>
              <TextInput style={s.input} value={name} onChangeText={setName}
                maxLength={20} autoCorrect={false} placeholder="Make it a good one"
                placeholderTextColor="#a8808d" />
              <Pressable style={[s.button, s.yellow]} onPress={join}>
                <Text style={s.buttonText}>Join the game</Text>
              </Pressable>
            </View>
          </>
        )}

        {phase === "waiting" && (
          <>
            <View style={[s.circle, s.yellow]}>
              <Text style={s.face}>{avatar}</Text>
            </View>
            <Text style={[s.heading, s.center]}>You're in, {name.trim()}!</Text>
            <Text style={[s.light, s.center]}>Waiting for the host to start...</Text>
            <Text style={s.subheading}>Who's here ({players.length})</Text>
            <View style={s.grid}>
              {players.map((p) => (
                <View key={p} style={[s.chip, p === name.trim() && s.yellow]}>
                  <Text style={s.dark}>{p}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {phase === "question" && question && (
          <>
            <View style={s.between}>
              <Text style={s.pill}>Question {number.index + 1} of {number.total}</Text>
              <Text style={s.timer}>{Math.ceil(timeLeft / 1000)}s</Text>
            </View>
            <View style={s.track}>
              <View style={[s.bar, { width: `${Math.min(100, timeLeft / (question.timeTaken * 10))}%` }]} />
            </View>
            <View style={s.card}>
              <Text style={s.question}>{question.text}</Text>
            </View>
            {question.options.map((o, i) => (
              <Pressable key={o.id} onPress={() => answer(o.id)}
                style={[s.row, s.option, selected === o.id && s.yellow,
                  (selected !== null || timeLeft <= 0) && selected !== o.id && s.faded]}>
                <Text style={s.letter}>{LETTERS[i]}</Text>
                <Text style={[s.dark, s.grow]}>{o.text}</Text>
              </Pressable>
            ))}
            <Text style={[s.light, s.center]}>
              {selected === null
                ? timeLeft <= 0 ? "Time's up!" : "Pick an answer. Faster means more points."
                : received ? "Locked in! Waiting for the others..." : "Sending your answer..."}
            </Text>
          </>
        )}

        {phase === "result" && question && result && (
          <>
            <Text style={s.heading}>
              {!result.answered ? (selected ? "Answer not counted" : "No answer recorded") : result.isCorrect ? `Nailed it! +${result.points}` : "Oof, not this time."}
            </Text>
            <Text style={s.light}>{question.text}</Text>
            {question.options.map((o, i) => {
              const right = o.id === result.correctOptionId;
              const mine = o.id === selected;
              return (
                <View key={o.id} style={[s.row, right ? s.yellow : mine ? s.darkBg : s.faded]}>
                  <Text style={s.letter}>{LETTERS[i]}</Text>
                  <Text style={[s.dark, s.grow, !right && mine && s.pink]}>{o.text}</Text>
                  <Text style={[s.small, !right && mine && s.pink]}>
                    {right ? "✓ correct" : mine ? "your pick" : ""}
                  </Text>
                </View>
              );
            })}
            <Text style={s.subheading}>Leaderboard</Text>
            <Board entries={board} myId={myId} limit={5} />
            <Text style={[s.light, s.center]}>Next question coming up...</Text>
          </>
        )}

        {phase === "ended" && (
          <>
            <Text style={[s.heading, s.center]}>That's a wrap!</Text>
            {myRank > 0 && (
              <Text style={[s.light, s.center]}>You finished #{myRank}, {name.trim()}. Nice one.</Text>
            )}
            <Board entries={board} myId={myId} />
            <Pressable style={[s.button, s.yellow]} onPress={() => leave()}>
              <Text style={s.buttonText}>Back home</Text>
            </Pressable>
          </>
        )}

        {!!error && <Text style={s.error}>{error}</Text>}
      </ScrollView>
    </View>
  );
}

const ink = "#43091f";
const pink = "#ffc2d1";
const gold = "#ffd24a";
const cream = "#fff5f7";
const edge = { borderWidth: 3, borderColor: ink };

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#5c0f2b", paddingTop: 48 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20 },
  logo: { fontSize: 28, fontWeight: "800", color: gold, letterSpacing: -1 },
  leave: { borderWidth: 3, borderColor: pink, borderRadius: 99, paddingHorizontal: 16, paddingVertical: 6 },
  leaveText: { color: pink, fontWeight: "800" },
  content: { flexGrow: 1, justifyContent: "center", padding: 20, paddingBottom: 48, gap: 12 },
  heading: { fontSize: 36, fontWeight: "800", color: cream, letterSpacing: -1 },
  subheading: { fontSize: 22, fontWeight: "800", color: cream, marginTop: 16 },
  light: { fontSize: 16, fontWeight: "600", color: pink },
  center: { textAlign: "center" },
  card: { ...edge, backgroundColor: pink, borderRadius: 28, padding: 20, gap: 12, boxShadow: `6px 6px 0px ${gold}` },
  circle: { ...edge, width: 112, height: 112, borderRadius: 56, alignSelf: "center", alignItems: "center", justifyContent: "center" },
  face: { fontSize: 56 },
  label: { color: ink, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center" },
  avatar: { ...edge, width: 56, height: 56, borderRadius: 16, backgroundColor: cream, alignItems: "center", justifyContent: "center" },
  emoji: { fontSize: 26 },
  input: { ...edge, backgroundColor: cream, borderRadius: 16, padding: 14, fontSize: 18, fontWeight: "700", color: ink },
  button: { ...edge, borderRadius: 16, padding: 16, alignItems: "center" },
  buttonText: { fontSize: 20, fontWeight: "800", color: ink },
  yellow: { backgroundColor: gold },
  darkBg: { backgroundColor: ink },
  faded: { opacity: 0.6 },
  chip: { ...edge, borderRadius: 99, backgroundColor: pink, paddingHorizontal: 16, paddingVertical: 8 },
  row: { ...edge, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: pink, borderRadius: 16, padding: 12 },
  option: { padding: 16 },
  dark: { fontSize: 18, fontWeight: "800", color: ink },
  pink: { color: pink },
  small: { fontSize: 13, fontWeight: "800", color: ink },
  grow: { flex: 1 },
  letter: { width: 34, height: 34, borderRadius: 17, overflow: "hidden", backgroundColor: ink, color: gold, textAlign: "center", lineHeight: 34, fontWeight: "800" },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pill: { backgroundColor: ink, color: gold, fontWeight: "800", borderRadius: 99, overflow: "hidden", paddingHorizontal: 14, paddingVertical: 6 },
  timer: { fontSize: 30, fontWeight: "800", color: gold },
  track: { height: 12, borderRadius: 6, backgroundColor: ink, overflow: "hidden" },
  bar: { height: "100%", backgroundColor: gold },
  question: { fontSize: 24, fontWeight: "800", color: ink },
  error: { backgroundColor: ink, color: gold, fontWeight: "700", padding: 12, borderRadius: 16, overflow: "hidden" },
});
import { useRef, useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet } from "react-native";

const SERVER_IP = "172.20.22.149";

type Phase = "join" | "waiting" | "question" | "result" | "ended";
type Question = { id: string; text: string; timeTaken: number; options: { id: string; text: string }[] };
type Entry = { playerId: string; username: string; score: number };

export default function App() {
  const [phase, setPhase] = useState<Phase>("join");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [question, setQuestion] = useState<Question | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState("");
  const [board, setBoard] = useState<Entry[]>([]);
  const socketRef = useRef<WebSocket | null>(null);

  function goBack(message: string) {
    const socket = socketRef.current;
    socketRef.current = null;
    socket?.close();
    setPhase("join");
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
      const msg = JSON.parse(event.data);
      if (msg.type === "joined") {
        joined = true;
        setPhase("waiting");
      } else if (msg.type === "question_started") {
        setQuestion(msg.question);
        setSelected(null);
        setError("");
        setPhase("question");
      } else if (msg.type === "question_ended") {
        const mine = msg.yourResult;
        setResult(!mine.answered ? "Too slow!" : mine.isCorrect ? `Correct! +${mine.points}` : "Wrong answer");
        setBoard(msg.leaderboard);
        setPhase("result");
      } else if (msg.type === "quiz_ended") {
        setBoard(msg.leaderboard);
        setPhase("ended");
      } else if (msg.type === "error") {
        if (joined) setError(msg.message);
        else goBack(msg.message);
      }
    };

    socket.onclose = () => {
      if (socketRef.current === socket) goBack("Connection lost.");
    };
  }

  function answer(optionId: string) {
    if (!question || selected) return;
    setSelected(optionId);
    socketRef.current?.send(
      JSON.stringify({ type: "submit_answer", questionId: question.id, optionId })
    );
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>quizo v2</Text>

      {phase === "join" && (
        <>
          <TextInput style={styles.input} placeholder="Game code" value={code}
            onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
          <TextInput style={styles.input} placeholder="Your name" value={name}
            onChangeText={setName} maxLength={20} />
          <Pressable style={styles.button} onPress={join}>
            <Text style={styles.buttonText}>Join game</Text>
          </Pressable>
        </>
      )}

      {phase === "waiting" && <Text style={styles.text}>You're in! Waiting for the host...</Text>}

      {phase === "question" && question && (
        <>
          <Text style={styles.text}>{question.text}</Text>
          <Text style={styles.text}>Time limit: {question.timeTaken}s</Text>
          {question.options.map((option) => (
            <Pressable key={option.id} onPress={() => answer(option.id)}
              style={[styles.button, selected && selected !== option.id && { opacity: 0.4 }]}>
              <Text style={styles.buttonText}>{option.text}</Text>
            </Pressable>
          ))}
        </>
      )}

      {(phase === "result" || phase === "ended") && (
        <>
          <Text style={styles.text}>{phase === "ended" ? "Final scores" : result}</Text>
          {board.map((p, i) => (
            <Text key={p.playerId} style={styles.text}>{i + 1}. {p.username}: {p.score}</Text>
          ))}
        </>
      )}

      {phase === "ended" && (
        <Pressable style={styles.button} onPress={() => goBack("")}>
          <Text style={styles.buttonText}>Play again</Text>
        </Pressable>
      )}

      <Text style={styles.text}>{error}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: "#5c0f2b" },
  title: { fontSize: 40, fontWeight: "800", color: "#ffd24a", marginBottom: 24 },
  input: { backgroundColor: "#fff5f7", borderRadius: 16, padding: 16, fontSize: 18, marginBottom: 12 },
  button: { backgroundColor: "#ffd24a", borderRadius: 16, padding: 16, marginTop: 12, alignItems: "center" },
  buttonText: { fontSize: 18, fontWeight: "800", color: "#43091f" },
  text: { color: "#ffc2d1", fontSize: 20, marginTop: 12 },
});
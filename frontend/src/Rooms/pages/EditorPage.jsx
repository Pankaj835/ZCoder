import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import Client from '../components/client';
import Editor from '../components/editor';
import RunPanel from '../components/RunPanel';
import { initSocket } from '../socket';
import { useLocation, useNavigate, Navigate, useParams } from 'react-router-dom';
import ACTIONS from '../Actions';
import './Editorpage.css';

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000').replace(/\/$/, '');

// Judge0 returns base64; decode it as UTF-8 (plain atob breaks on non-ASCII output)
const decodeBase64 = (str) => {
  if (!str) return '';
  const bytes = Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

const EditorPage = () => {
  const socketRef = useRef(null);
  const codeRef = useRef('');
  const location = useLocation();
  const { roomId } = useParams();
  const reactNavigator = useNavigate();
  const [clients, setClients] = useState([]);
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('54');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [ranBy, setRanBy] = useState('');
  const [running, setRunning] = useState(false);

  // Always holds the latest values, so socket handlers never read stale state
  const stateRef = useRef({});
  stateRef.current = { language, input, output, ranBy };

  useEffect(() => {
    if (!location.state?.username) return;

    const handleErrors = (error) => {
      console.error('Socket error:', error);
      toast.error('Socket connection failed, try again later.');
      reactNavigator('/rooms');
    };

    const handleJoined = ({ clients, username }) => {
      if (username !== location.state?.username) {
        toast.success(`${username} joined the room.`);
      }
      setClients(clients);
    };

    const handleRequestSync = ({ targetSocketId }) => {
      socketRef.current?.emit(ACTIONS.SYNC_CODE, {
        code: codeRef.current,
        ...stateRef.current,
        socketId: targetSocketId,
      });
    };

    const handleDisconnected = ({ socketId, username }) => {
      if (username) {
        toast.success(`${username} left the room.`);
      }
      setClients(prev => prev.filter(client => client.socketId !== socketId));
    };

    const handleSyncCode = ({ code, language, input, output, ranBy }) => {
      setCode(code);
      codeRef.current = code;
      if (language) setLanguage(language);
      if (typeof input === 'string') setInput(input);
      if (typeof output === 'string') setOutput(output);
      if (ranBy) setRanBy(ranBy);
    };

    const handleLanguageChange = ({ language }) => setLanguage(language);
    const handleInputChange = ({ input }) => setInput(input);
    const handleOutputChange = ({ output, ranBy }) => {
      setOutput(output);
      setRanBy(ranBy || '');
    };

    const init = async () => {
      try {
        socketRef.current = await initSocket();

        socketRef.current.on('connect_error', handleErrors);
        socketRef.current.on('connect_failed', handleErrors);

        socketRef.current.on(ACTIONS.JOINED, handleJoined);
        socketRef.current.on(ACTIONS.REQUEST_SYNC, handleRequestSync);
        socketRef.current.on(ACTIONS.DISCONNECTED, handleDisconnected);
        socketRef.current.on(ACTIONS.SYNC_CODE, handleSyncCode);
        socketRef.current.on(ACTIONS.LANGUAGE_CHANGE, handleLanguageChange);
        socketRef.current.on(ACTIONS.INPUT_CHANGE, handleInputChange);
        socketRef.current.on(ACTIONS.OUTPUT_CHANGE, handleOutputChange);

        socketRef.current.emit(ACTIONS.JOIN, {
          roomId,
          username: location.state?.username,
        });
      } catch (error) {
        handleErrors(error);
      }
    };

    init();

    return () => {
      if (socketRef.current) {
        socketRef.current.off('connect_error', handleErrors);
        socketRef.current.off('connect_failed', handleErrors);
        socketRef.current.off(ACTIONS.JOINED, handleJoined);
        socketRef.current.off(ACTIONS.REQUEST_SYNC, handleRequestSync);
        socketRef.current.off(ACTIONS.DISCONNECTED, handleDisconnected);
        socketRef.current.off(ACTIONS.SYNC_CODE, handleSyncCode);
        socketRef.current.off(ACTIONS.LANGUAGE_CHANGE, handleLanguageChange);
        socketRef.current.off(ACTIONS.INPUT_CHANGE, handleInputChange);
        socketRef.current.off(ACTIONS.OUTPUT_CHANGE, handleOutputChange);
        socketRef.current.disconnect();
      }
    };
  }, [location.state?.username, reactNavigator, roomId]);

  if (!location.state?.username) {
    return <Navigate to="/" />;
  }

  const copyRoomId = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      toast.success('Room ID has been copied to your clipboard');
    } catch (err) {
      toast.error('Could not copy the Room ID');
      console.error(err);
    }
  };

  const onLanguageChange = (lang) => {
    setLanguage(lang);
    socketRef.current?.emit(ACTIONS.LANGUAGE_CHANGE, { roomId, language: lang });
  };

  const onInputChange = (value) => {
    setInput(value);
    socketRef.current?.emit(ACTIONS.INPUT_CHANGE, { roomId, input: value });
  };

  // Shows the output here and sends it to everyone else in the room
  const publishOutput = (text) => {
    const username = location.state?.username;
    setOutput(text);
    setRanBy(username);
    socketRef.current?.emit(ACTIONS.OUTPUT_CHANGE, { roomId, output: text, ranBy: username });
  };

  const runCode = async () => {
    if (running) return;
    const source = codeRef.current;
    if (!source.trim()) {
      toast.error('Write some code first.');
      return;
    }

    setRunning(true);
    publishOutput('Running…');

    try {
      const response = await fetch(`${BACKEND_URL}/api/v1/compile/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language_id: parseInt(language, 10),
          source_code: source,
          stdin: input,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.msg || result.message || 'Execution failed');
      }

      if (result.compile_output) {
        publishOutput(`Compile Error:\n${decodeBase64(result.compile_output)}`);
      } else if (result.stderr) {
        publishOutput(`Runtime Error:\n${decodeBase64(result.stderr)}`);
      } else {
        publishOutput(decodeBase64(result.stdout) || 'No output');
      }
    } catch (error) {
      publishOutput(
        error instanceof TypeError
          ? `Error: Cannot reach the server at ${BACKEND_URL}.`
          : `Error: ${error.message}`
      );
    } finally {
      setRunning(false);
    }
  };

  const leaveRoom = () => {
    reactNavigator('/home/bookmark');
  };

  return (
    <div className="mainWrap">
      <div className="aside">
        <div className="asideInner">
          <h3 className="roomMembers">Room Members</h3>
          <div className="clientList">
            {clients.map(client => (
              <Client key={client.socketId} username={client.username} />
            ))}
          </div>
        </div>
        <button className="btn copyBtn" onClick={copyRoomId}>Copy ROOM ID</button>
        <button className="btn leaveBtn" onClick={leaveRoom}>Leave</button>
      </div>
      <div className="editorWrap">
        <div className="editor-container">
          <Editor
            socketRef={socketRef}
            roomId={roomId}
            code={code}
            onCodeChange={(newCode) => {
              codeRef.current = newCode;
              setCode(newCode);
            }}
          />
        </div>
        <RunPanel
          language={language}
          onLanguageChange={onLanguageChange}
          input={input}
          onInputChange={onInputChange}
          output={output}
          ranBy={ranBy}
          running={running}
          onRun={runCode}
        />
      </div>
    </div>
  );
};

export default EditorPage;

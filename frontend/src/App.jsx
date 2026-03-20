import { useCallback, useEffect, useMemo, useState } from 'react';
import ReactFlow, { Background, Controls, MarkerType, useEdgesState, useNodesState, } from 'reactflow';
import 'reactflow/dist/style.css';

const INPUT_NODE_ID = '1';
const OUTPUT_NODE_ID = '2';

function InputNode({ data }) {
  return (
    <div style={{ padding: 10, width: 260, borderRadius: 8, border: '1px solid #a4a6b2', background: '#ffffff' }}>
      <strong>Prompt</strong>
      <textarea
        value={data.prompt}
        onChange={(e) => data.onPromptChange(e.target.value)}
        rows={4}
        style={{ width: '100%', marginTop: 6, fontSize: 14, borderRadius: 4, border: '1px solid #c5c9d7', padding: 6 }}
      />
      <button
        onClick={data.onRun}
        style={{ marginTop: 8, marginRight: 6, width: 100, background: '#3b82f6', border: 'none', color: '#fff', borderRadius: 4, padding: '6px 8px' }}
      >
        Run Flow
      </button>
      <button
        onClick={data.onSave}
        style={{ marginTop: 8, width: 100, background: '#10b981', border: 'none', color: '#fff', borderRadius: 4, padding: '6px 8px' }}
      >
        Save
      </button>
    </div>
  );
}

function OutputNode({ data }) {
  return (
    <div style={{ padding: 10, width: 260, borderRadius: 8, border: '1px solid #a4a6b2', background: '#f3f4f6' }}>
      <strong>AI Answer</strong>
      <div style={{ marginTop: 8, minHeight: 100, whiteSpace: 'pre-wrap', color: '#1f2937' }}>
        {data.answer || 'Pending...'}
      </div>
    </div>
  );
}

const nodeTypes = { inputNode: InputNode, outputNode: OutputNode };

export default function App() {
  const [prompt, setPrompt] = useState('What is the capital of France?');
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState('Idle');
  const [history, setHistory] = useState([]);

  const [nodes, setNodes, onNodesChange] = useNodesState([
    {
      id: INPUT_NODE_ID,
      type: 'inputNode',
      position: { x: 20, y: 50 },
      data: {
        prompt,
        onPromptChange: setPrompt,
        onRun: () => runFlow(prompt),
        onSave: () => savePair(prompt, answer),
      }
    },
    {
      id: OUTPUT_NODE_ID,
      type: 'outputNode',
      position: { x: 360, y: 50 },
      data: { answer }
    }
  ]);

  const [edges, setEdges, onEdgesChange] = useEdgesState([
    {
      id: 'e1-2',
      source: INPUT_NODE_ID,
      target: OUTPUT_NODE_ID,
      markerEnd: { type: MarkerType.Arrow } 
    }
  ]);

  useEffect(() => {
    setNodes((nds) => nds.map((node) => {
      if (node.id === INPUT_NODE_ID) {
        return { ...node, data: { ...node.data, prompt, onPromptChange: setPrompt, onRun: () => runFlow(prompt), onSave: () => savePair(prompt, answer) } };
      }
      if (node.id === OUTPUT_NODE_ID) {
        return { ...node, data: { ...node.data, answer } };
      }
      return node;
    }));
  }, [prompt, answer]);

  const runFlow = useCallback(async (currentPrompt) => {
    if (!currentPrompt.trim()) {
      setStatus('Prompt is empty');
      return;
    }

    setStatus('Calling AI...');

    try {
      const res = await fetch('http://localhost:4000/api/ask-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: currentPrompt })
      });

      if (!res.ok) {
        const err = await res.json();
        setStatus(`AI error: ${err.error || res.statusText}`);
        return;
      }

      const { answer: aiAnswer } = await res.json();
      setAnswer(aiAnswer);
      setStatus('AI response received');
    } catch (err) {
      setStatus(`Network error: ${err.message}`);
    }
  }, []);

  const savePair = useCallback(async (currentPrompt, currentAnswer) => {
    if (!currentPrompt || !currentAnswer) {
      setStatus('Enter prompt and get answer before saving');
      return;
    }

    try {
      const res = await fetch('http://localhost:4000/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: currentPrompt, answer: currentAnswer })
      });

      if (!res.ok) {
        const err = await res.json();
        setStatus(`Save error: ${err.error || res.statusText}`);
        return;
      }

      const result = await res.json();
      setStatus(`Saved to DB with id ${result.id}`);
      fetchHistory();
    } catch (err) {
      setStatus(`Save network error: ${err.message}`);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch('http://localhost:4000/api/history');
      if (!res.ok) return;
      const data = await res.json();
      setHistory(data.history || []);
    } catch (_) {
      // do nothing
    }
  }, []);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  return (
    <div style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: 10, borderBottom: '1px solid #d1d5db', background: '#fff' }}>
        <strong>AI Flow App</strong>
        <span style={{ marginLeft: 16, fontSize: 14 }}>{status}</span>
      </div>

      <div style={{ flex: 1, display: 'flex' }}>
        <div style={{ flex: 1 }}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            fitView
            nodeTypes={nodeTypes}
          >
            <Background />
            <Controls />
          </ReactFlow>
        </div>

        <div style={{ width: 320, borderLeft: '1px solid #d1d5db', padding: 14, overflowY: 'auto' }}>
          <h4 style={{margin:0}}>History (latest saved)</h4>
          {history.length === 0 && <p style={{ color: '#6b7280' }}>No saved items yet.</p>}
          {history.map((item) => (
            <div key={item._id} style={{ border: '1px solid #e5e7eb', borderRadius: 6, padding: 8, marginTop: 8, background: '#fff' }}>
              <div style={{ fontSize: 12, color: '#6b7280' }}>{new Date(item.createdAt).toLocaleString()}</div>
              <div style={{ fontWeight: 600 }}>Prompt:</div>
              <div>{item.prompt}</div>
              <div style={{ fontWeight: 600, marginTop: 6 }}>Answer:</div>
              <div>{item.answer}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

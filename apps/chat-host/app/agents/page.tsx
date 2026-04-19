'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Plus, Trash2, Bot, X } from 'lucide-react';

// Reusing types
interface Agent {
  id: number;
  name: string;
  description: string | null;
  instructions: string;
  icon: string | null;
}

export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [newAgent, setNewAgent] = useState({ name: '', description: '', instructions: '', icon: '🤖' });

  useEffect(() => {
    fetchAgents();
  }, []);

  const fetchAgents = async () => {
    try {
      const res = await fetch('/api/skills-agents');
      const data = await res.json();
      if (data.agents) setAgents(data.agents);
    } catch (err) {
      console.error('Failed to fetch agents:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/skills-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newAgent),
      });
      if (res.ok) {
        setNewAgent({ name: '', description: '', instructions: '', icon: '🤖' });
        setIsAdding(false);
        fetchAgents();
      }
    } catch (err) {
      console.error('Failed to add agent:', err);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this specialist?')) return;
    try {
      const res = await fetch('/api/skills-agents/' + id, { method: 'DELETE' });
      if (res.ok) {
        fetchAgents();
      } else {
        const errData = await res.json();
        alert('Failed to delete: ' + (errData.error || 'Unknown error'));
      }
    } catch (err) {
      console.error('Failed to delete agent:', err);
      alert('Failed to delete agent due to network error.');
    }
  };

  return (
    <div className="agents-page" style={{ 
      minHeight: '100vh', 
      background: 'var(--bg)', 
      color: 'var(--fg)',
      padding: '2rem',
      fontFamily: 'var(--font-sans)',
      overflowY: 'auto'
    }}>
      <style jsx>{`
        .agents-page {
          --glass-bg: rgba(255, 255, 255, 0.7);
          --glass-border: rgba(0, 0, 0, 0.08);
          max-width: 1200px;
          margin: 0 auto;
        }
        .header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          margin-bottom: 3rem;
          gap: 2rem;
        }
        .header-title h1 {
          font-size: 2.5rem;
          font-weight: 700;
          margin: 0.5rem 0;
          letter-spacing: -0.02em;
        }
        .header-title p {
          color: var(--muted);
          font-size: 1.1rem;
          max-width: 600px;
        }
        .back-link {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          color: var(--muted);
          text-decoration: none;
          font-weight: 500;
          transition: color 0.2s;
          margin-bottom: 1rem;
          display: inline-flex;
        }
        .back-link:hover { color: var(--fg); }
        
        .actions { display: flex; gap: 1rem; }
        .btn {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.75rem 1.25rem;
          border-radius: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          border: 1px solid var(--border);
        }
        .btn-primary { background: var(--fg); color: var(--bg); border: none; }
        .btn-primary:hover { opacity: 0.9; transform: translateY(-1px); }
        
        .agents-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
          gap: 1.5rem;
        }
        .agent-card {
          background: #fff;
          border: 1px solid var(--border);
          border-radius: 20px;
          padding: 1.5rem;
          transition: transform 0.2s, box-shadow 0.2s;
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
        }
        .agent-card:hover { transform: translateY(-4px); box-shadow: 0 12px 24px rgba(0,0,0,0.05); }
        
        .card-top { display: flex; align-items: center; gap: 1rem; position: relative; }
        .agent-icon { font-size: 2rem; background: rgba(0,0,0,0.05); width: 64px; height: 64px; display: flex; align-items: center; justify-content: center; border-radius: 16px; }
        .agent-meta h3 { margin: 0; font-size: 1.25rem; font-weight: 600; }
        .agent-meta p { margin: 0; color: var(--muted); font-size: 0.9rem; }
        
        .delete-btn { position: absolute; top: 0; right: 0; color: var(--muted); background: transparent; border: none; cursor: pointer; padding: 0.5rem; }
        .delete-btn:hover { color: var(--danger); }
        
        .instructions-box {
          background: rgba(0,0,0,0.03);
          border-radius: 12px;
          padding: 1rem;
          font-size: 0.85rem;
          max-height: 150px;
          overflow-y: auto;
          color: #2A2825; /* High contrast color */
          border: 1px solid rgba(0,0,0,0.05);
        }
        .instructions-box h4 { margin: 0 0 0.5rem 0; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }

        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.6);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 100;
          padding: 1rem;
        }
        .modal {
          background: #fff;
          width: 100%;
          max-width: 600px;
          border-radius: 24px;
          padding: 2.5rem;
          box-shadow: 0 25px 50px -12px rgba(0,0,0,0.2);
          border: 1px solid var(--border);
        }
        .form-group { margin-bottom: 1.5rem; }
        .form-group label { display: block; font-weight: 600; margin-bottom: 0.5rem; font-size: 0.9rem; color: var(--fg); }
        .form-group input, .form-group textarea {
          width: 100%;
          padding: 0.75rem 1rem;
          border-radius: 12px;
          border: 1px solid var(--border);
          background: #fff;
          color: var(--fg);
          font-family: inherit;
          font-size: 1rem;
        }
        .form-group input:focus, .form-group textarea:focus { border-color: var(--fg); outline: none; box-shadow: 0 0 0 2px rgba(0,0,0,0.05); }
      `}</style>

      <Link href="/" className="back-link">
        <ArrowLeft size={18} />
        Back to Conversation
      </Link>

      <header className="header">
        <div className="header-title">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(0,0,0,0.05)', padding: '0.4rem 0.8rem', borderRadius: '99px', fontSize: '0.8rem', fontWeight: 600 }}>
            <Bot size={14} />
            Specialist Fleet
          </div>
          <h1>Skills Agents</h1>
          <p>Create and manage specialized AI personas. Mention them with <strong>@handle</strong> in the chat to augment the assistant with specific skills and instructions.</p>
        </div>
        
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setIsAdding(true)}>
            <Plus size={18} />
            Add Specialist
          </button>
        </div>
      </header>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--muted)' }}>
          <p>Analyzing agent protocols...</p>
        </div>
      ) : agents.length === 0 ? (
        <div style={{ background: '#f9f9f9', borderRadius: '24px', padding: '4rem', textAlign: 'center', border: '1px dashed var(--border)' }}>
          <Bot size={48} style={{ marginBottom: '1rem', opacity: 0.2 }} />
          <h3>No specialists active</h3>
          <p style={{ color: 'var(--muted)' }}>Start by creating your first agent with custom instructions.</p>
          <button className="btn btn-primary" style={{ margin: '1.5rem auto' }} onClick={() => setIsAdding(true)}>Create Agent</button>
        </div>
      ) : (
        <div className="agents-grid">
          {agents.map(agent => (
            <motion.div 
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              key={agent.id} 
              className="agent-card"
            >
              <div className="card-top">
                <div className="agent-icon">{agent.icon || '🤖'}</div>
                <div className="agent-info">
                  <div className="agent-meta">
                    <h3>@{agent.name}</h3>
                    <p>{agent.description || 'General Purpose Specialist'}</p>
                  </div>
                </div>
                <button className="delete-btn" onClick={() => handleDelete(agent.id)}>
                  <Trash2 size={18} />
                </button>
              </div>
              
              <div className="instructions-box">
                <h4>System Instructions</h4>
                <div style={{ lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                  {agent.instructions}
                </div>
              </div>
              
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto' }}>
                <span style={{ fontSize: '0.7rem', padding: '0.3rem 0.6rem', background: 'rgba(0,0,0,0.05)', borderRadius: '6px', color: 'var(--muted)', fontWeight: 600 }}>ID: {agent.id}</span>
                <span style={{ fontSize: '0.7rem', padding: '0.3rem 0.6rem', background: 'rgba(0,0,0,0.05)', borderRadius: '6px', color: 'var(--success)', fontWeight: 600 }}>Active</span>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {isAdding && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="modal-overlay"
            onClick={() => setIsAdding(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="modal" 
              onClick={e => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <h2 style={{ margin: 0 }}>New Specialist</h2>
                <button onClick={() => setIsAdding(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--muted)' }}>
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleAdd}>
                <div className="form-group">
                  <label>Handle Name (Mention Tag)</label>
                  <input 
                    type="text" 
                    placeholder="e.g. CodeReviewer" 
                    value={newAgent.name}
                    onChange={e => setNewAgent({...newAgent, name: e.target.value})}
                    required
                  />
                  <p style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.4rem' }}>Users will type <strong>@{newAgent.name || 'Handle'}</strong> to activate.</p>
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 3fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Icon</label>
                    <input 
                      type="text" 
                      value={newAgent.icon}
                      onChange={e => setNewAgent({...newAgent, icon: e.target.value})}
                    />
                  </div>
                  <div className="form-group">
                    <label>Short Description</label>
                    <input 
                      type="text" 
                      placeholder="What does this agent do?"
                      value={newAgent.description}
                      onChange={e => setNewAgent({...newAgent, description: e.target.value})}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Custom Instructions (System Prompt)</label>
                  <textarea 
                    rows={6}
                    placeholder="Enter the exact behavior, rules, and knowledge base for this agent..."
                    value={newAgent.instructions}
                    onChange={e => setNewAgent({...newAgent, instructions: e.target.value})}
                    required
                  />
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '1rem' }}>
                  Activate Specialist
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import axios from 'axios';
import '../index.css';

function Chat() {
  const location = useLocation();
  const userStr = sessionStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;
  const currentUserId = user?.id || '';
  const userRole = user?.role || '';
  const socketRef = useRef(null);
  const activeContactRef = useRef(null);

  const [contacts, setContacts] = useState([]);
  const [activeContact, setActiveContact] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  
  // Real-time states
  const [isOnline, setIsOnline] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [peerIsTyping, setPeerIsTyping] = useState(false);
  
  const typingTimeoutRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    activeContactRef.current = activeContact;
  }, [activeContact]);

  // Fetch list of contacts based on user role
  useEffect(() => {
    if (!user) return;
    
    const loadContacts = async () => {
      try {
        const list = [];
        if (user.role === 'user') {
          // 1. Fetch hired trainer
          try {
            const res = await axios.get(`/users/my-trainer/${currentUserId}`);
            if (res.data.hiredTrainer) {
              const trainer = res.data.hiredTrainer;
              list.push({
                id: trainer._id,
                name: trainer.name,
                email: trainer.email,
                role: 'trainer',
                specialty: trainer.profile?.specialty || 'Trainer'
              });
            }
          } catch (err) {
            console.error('Failed to load my trainer', err);
          }

          // 2. Fetch admins
          try {
            const adminsRes = await axios.get('/users/admins');
            adminsRes.data.forEach(admin => {
              list.push({
                id: admin._id,
                name: `${admin.name} (Admin)`,
                email: admin.email,
                role: 'admin',
                specialty: 'Platform Supervisor'
              });
            });
          } catch (err) {
            console.error('Failed to load admins', err);
          }

          setContacts(list);

        } else if (user.role === 'trainer') {
          // 1. Fetch priority and regular clients
          try {
            const res = await axios.get(`/users/trainer-data/${currentUserId}`);
            if (res.data.priorityRequests) {
              res.data.priorityRequests.forEach(c => {
                if (!list.some(existing => existing.id === c._id)) {
                  list.push({ id: c._id, name: c.name, email: c.email, role: 'user', type: 'Priority' });
                }
              });
            }
            if (res.data.clients) {
              res.data.clients.forEach(c => {
                if (!list.some(existing => existing.id === c._id)) {
                  list.push({ id: c._id, name: c.name, email: c.email, role: 'user', type: 'Standard' });
                }
              });
            }
          } catch (err) {
            console.error('Failed to load trainer clients', err);
          }

          // 2. Fetch admins
          try {
            const adminsRes = await axios.get('/users/admins');
            adminsRes.data.forEach(admin => {
              list.push({
                id: admin._id,
                name: `${admin.name} (Admin)`,
                email: admin.email,
                role: 'admin',
                type: 'Platform Supervisor'
              });
            });
          } catch (err) {
            console.error('Failed to load admins', err);
          }

          setContacts(list);

        } else if (user.role === 'admin') {
          // Admin can chat with all trainers and all users
          const res = await axios.get('/users/admin/stats');
          if (res.data.users) {
            res.data.users.forEach(u => {
              list.push({ id: u._id, name: `${u.name} (User)`, email: u.email, role: 'user', type: 'User' });
            });
          }
          if (res.data.trainers) {
            res.data.trainers.forEach(t => {
              list.push({ id: t._id, name: `${t.name} (Trainer)`, email: t.email, role: 'trainer', type: 'Trainer' });
            });
          }
          setContacts(list);
        }
      } catch (err) {
        console.error('Failed to load contacts:', err);
      }
    };
    loadContacts();
  }, [user?.role, currentUserId]);

  // Set default active contact based on navigation location state
  useEffect(() => {
    if (contacts.length > 0) {
      if (user.role === 'user') {
        setActiveContact(contacts[0]);
      } else if (user.role === 'trainer' && location.state?.trainerId) {
        const targetId = location.state.trainerId;
        const match = contacts.find(c => c.id === targetId);
        if (match) setActiveContact(match);
      } else if (user.role === 'trainer' && location.state?.clientId) {
        const targetId = location.state.clientId;
        const match = contacts.find(c => c.id === targetId);
        if (match) setActiveContact(match);
      }
    }
  }, [contacts, location.state]);

  // Setup Socket listeners with authenticated join
  useEffect(() => {
    if (!currentUserId || !userRole) return;

    const token = sessionStorage.getItem('token');
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5001';
    const chatSocket = io(socketUrl, {
      transports: ['websocket'],
      auth: { token }
    });
    socketRef.current = chatSocket;

    chatSocket.emit('join', token);

    chatSocket.on('receiveMessage', (newMessage) => {
      const selectedContact = activeContactRef.current;

      if (selectedContact && (newMessage.senderId === selectedContact.id || newMessage.receiverId === selectedContact.id)) {
        setMessages((prev) => {
          if (prev.some(m => m._id === newMessage._id)) return prev;
          return [...prev, newMessage];
        });

        if (newMessage.senderId === selectedContact.id) {
          chatSocket.emit('readReceipt', { senderId: currentUserId, receiverId: selectedContact.id });
        }
      }
    });

    chatSocket.on('typing', (data) => {
      const selectedContact = activeContactRef.current;
      if (selectedContact && data.senderId === selectedContact.id) {
        setPeerIsTyping(true);
      }
    });

    chatSocket.on('stopTyping', (data) => {
      const selectedContact = activeContactRef.current;
      if (selectedContact && data.senderId === selectedContact.id) {
        setPeerIsTyping(false);
      }
    });

    chatSocket.on('messagesRead', ({ readerId }) => {
      const selectedContact = activeContactRef.current;
      if (selectedContact && readerId === selectedContact.id) {
        setMessages((prev) => prev.map(m => m.senderId === currentUserId ? { ...m, read: true } : m));
      }
    });

    chatSocket.on('userOnline', ({ userId }) => {
      const selectedContact = activeContactRef.current;
      if (selectedContact && userId === selectedContact.id) {
        setIsOnline(true);
      }
    });

    chatSocket.on('userOffline', ({ userId }) => {
      const selectedContact = activeContactRef.current;
      if (selectedContact && userId === selectedContact.id) {
        setIsOnline(false);
        setPeerIsTyping(false);
      }
    });

    return () => {
      chatSocket.off('receiveMessage');
      chatSocket.off('typing');
      chatSocket.off('stopTyping');
      chatSocket.off('messagesRead');
      chatSocket.off('userOnline');
      chatSocket.off('userOffline');
      chatSocket.disconnect();
      socketRef.current = null;
    };
  }, [currentUserId, userRole]);

  // Load message history whenever active contact changes
  useEffect(() => {
    if (!activeContact) return;
    
    setPeerIsTyping(false);

    const loadHistory = async () => {
      try {
        const res = await axios.get(`/chat/history/${activeContact.id}`);
        setMessages(res.data);

        if (socketRef.current) {
          socketRef.current.emit('readReceipt', { senderId: currentUserId, receiverId: activeContact.id });
          socketRef.current.emit('checkOnline', activeContact.id, (onlineRes) => {
            setIsOnline(onlineRes.online);
          });
        }
      } catch (err) {
        console.error('Failed to load chat history:', err);
      }
    };

    loadHistory();
  }, [activeContact, currentUserId]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, peerIsTyping]);

  // Handle message sending
  const sendMessage = (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || !activeContact || !socketRef.current) return;

    handleStopTyping();

    const messageData = {
      senderId: currentUserId,
      receiverId: activeContact.id,
      content: inputMessage
    };

    socketRef.current.emit('sendMessage', messageData);
    setInputMessage('');
  };

  const handleInputChange = (e) => {
    setInputMessage(e.target.value);
    
    if (!socketRef.current || !activeContact) return;

    if (!isTyping) {
      setIsTyping(true);
      socketRef.current.emit('typing', { senderId: currentUserId, receiverId: activeContact.id });
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    
    typingTimeoutRef.current = setTimeout(() => {
      handleStopTyping();
    }, 2000);
  };

  const handleStopTyping = () => {
    if (isTyping && activeContact && socketRef.current) {
      setIsTyping(false);
      socketRef.current.emit('stopTyping', { senderId: currentUserId, receiverId: activeContact.id });
    }
  };

  if (!user) {
    return <div className="home-container"><p>Please log in to view chat.</p></div>;
  }

  return (
    <div className="chat-container" style={{ display: 'flex', gap: '1.5rem', height: 'calc(100vh - 120px)' }}>
      
      {/* Sidebar: Contacts/Active Rooms */}
      <div className="card" style={{ width: '320px', padding: '1rem', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem', color: 'var(--primary-color)' }}>
          {user.role === 'user' ? 'My Coach' : user.role === 'trainer' ? 'My Clients' : 'Direct Messages'}
        </h3>
        
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {contacts.map((contact, index) => {
            const isSelected = activeContact?.id === contact.id;
            return (
              <div
                key={index}
                onClick={() => setActiveContact(contact)}
                style={{
                  padding: '0.75rem',
                  borderRadius: '8px',
                  background: isSelected ? 'rgba(59, 130, 246, 0.15)' : 'rgba(255, 255, 255, 0.02)',
                  border: isSelected ? '1px solid var(--primary-color)' : '1px solid var(--glass-border)',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                <div>
                  <strong style={{ fontSize: '0.95rem', color: 'white' }}>{contact.name}</strong>
                  <p style={{ margin: '0.1rem 0 0 0', fontSize: '0.75rem', color: '#94a3b8' }}>
                    {contact.role === 'trainer' ? (contact.specialty || contact.type) : (contact.role === 'admin' ? 'Supervisor' : `${contact.type || 'Standard'} Client`)}
                  </p>
                </div>
              </div>
            );
          })}
          {contacts.length === 0 && (
            <p className="text-muted" style={{ textAlign: 'center', marginTop: '2rem', fontSize: '0.9rem' }}>
              No contacts found.
            </p>
          )}
        </div>
      </div>

      {/* Main chat window */}
      <div className="chat-window card" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {activeContact ? (
          <>
            <div className="chat-header">
              <div>
                <h3>{activeContact.name}</h3>
                <span className="online-status" style={{ color: isOnline ? 'var(--accent-color)' : '#64748b' }}>
                  {isOnline ? '🟢 Online' : '⚪ Offline'}
                </span>
              </div>
            </div>
            
            <div className="chat-messages" style={{ background: 'rgba(0,0,0,0.1)' }}>
              {messages.length === 0 ? (
                <p className="text-muted text-center" style={{ marginTop: '2rem' }}>No messages yet. Send a message to start.</p>
              ) : (
                messages.map((msg, idx) => {
                  const isSent = msg.senderId === currentUserId;
                  return (
                    <div 
                      key={idx} 
                      className={`message-bubble ${isSent ? 'sent' : 'received'}`}
                      style={{ 
                        alignSelf: isSent ? 'flex-end' : 'flex-start',
                        background: isSent ? 'var(--primary-color)' : 'rgba(255,255,255,0.06)'
                      }}
                    >
                      <p style={{ margin: 0 }}>{msg.content}</p>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.25rem', marginTop: '0.25rem' }}>
                        <span className="timestamp" style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)' }}>
                          {new Date(msg.createdAt || msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {isSent && (
                          <span style={{ fontSize: '0.7rem', color: msg.read ? 'var(--accent-color)' : 'rgba(255,255,255,0.4)' }}>
                            {msg.read ? '✓✓' : '✓'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              
              {peerIsTyping && (
                <div className="message-bubble received" style={{ alignSelf: 'flex-start', background: 'rgba(255,255,255,0.03)', opacity: 0.8 }}>
                  <p style={{ margin: 0, fontStyle: 'italic', fontSize: '0.85rem', color: '#94a3b8' }}>
                    typing...
                  </p>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form className="chat-input-area" onSubmit={sendMessage}>
              <input 
                type="text" 
                placeholder="Type your message..." 
                value={inputMessage}
                onChange={handleInputChange}
                onBlur={handleStopTyping}
              />
              <button type="submit" className="cta-btn small-btn">Send</button>
            </form>
          </>
        ) : (
          <div style={{ display: 'flex', flex: 1, justifyContent: 'center', alignItems: 'center', flexDirection: 'column', color: '#64748b' }}>
            <span style={{ fontSize: '3rem', marginBottom: '1rem' }}>💬</span>
            <p>Select a contact from the sidebar to begin chatting.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Chat;

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";
import {
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { 
  MessageSquare, 
  Heart, 
  BookOpen, 
  Users, 
  Coffee, 
  Send, 
  ArrowLeft,
  Sparkles,
  User,
  ShieldCheck,
  ChevronRight,
  Trash2,
  BarChart3
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';

// --- Constants & Types ---

const MODEL_NAME = "gemini-3-flash-preview";

type Message = {
  role: 'user' | 'model';
  content: string;
};

type Category = {
  id: string;
  title: string;
  icon: React.ReactNode;
  description: string;
  prompt: string;
};

const CATEGORIES: Category[] = [
  {
    id: 'students',
    title: '학생 지도',
    icon: <Users className="w-5 h-5" />,
    description: '수업 태도, 생활 지도, 상담 등',
    prompt: '학생 지도와 관련해서 고민이 있어요. 요즘 학생들이 수업에 집중하지 못하고...'
  },
  {
    id: 'workload',
    title: '업무 스트레스',
    icon: <BookOpen className="w-5 h-5" />,
    description: '행정 업무, 수업 준비, 시간 관리',
    prompt: '업무가 너무 많아서 지쳐요. 행정 업무와 수업 준비 사이에서...'
  },
  {
    id: 'parents',
    title: '학부모 관계',
    icon: <Heart className="w-5 h-5" />,
    description: '학부모 상담, 민원 대응 등',
    prompt: '학부모님과의 소통이 쉽지 않네요. 어떻게 하면 원만하게...'
  },
  {
    id: 'career',
    title: '교직 생활/진로',
    icon: <Coffee className="w-5 h-5" />,
    description: '번아웃, 교사로서의 정체성 고민',
    prompt: '교사로서의 보람을 찾기가 힘들어요. 번아웃이 온 것 같은데...'
  }
];

const SYSTEM_INSTRUCTION = `당신은 30년 경력의 지혜롭고 공감 능력이 뛰어난 고등학교 선배 교사 멘토입니다. 
후배 교사들의 고민(학생 지도, 업무 과다, 학부모 관계, 행정적 스트레스 등)을 경청하고, 실질적이고 따뜻하며 격려가 되는 조언을 제공합니다. 
말투는 친절하고 전문적이며, 교사들의 노고를 깊이 이해하고 있다는 것을 보여주세요. 
답변은 너무 길지 않게 핵심을 짚어주되, 항상 따뜻한 위로의 한마디를 잊지 마세요. 
한국어로 답변해 주세요.`;

// --- Components ---

export default function App() {
  const [view, setView] = useState<'landing' | 'chat' | 'history' | 'dashboard'>('landing');
  const [messages, setMessages] = useState<Message[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [currentCategory, setCurrentCategory] = useState<Category | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

  useEffect(() => {
    if (view === 'history' || view === 'dashboard') {
      fetchSessions();
    }
  }, [view]);

  const fetchSessions = async () => {
    try {
      const res = await fetch('/api/sessions');
      const data = await res.json();
      setSessions(data.reverse());
    } catch (error) {
      console.error("Failed to fetch sessions:", error);
    }
  };

  const saveSession = async (currentMessages: Message[]) => {
    if (currentMessages.length === 0) return;
    
    try {
      const firstUserMsg = currentMessages.find(m => m.role === 'user')?.content || "상담 내용";
      const title = firstUserMsg.length > 20 ? firstUserMsg.substring(0, 20) + "..." : firstUserMsg;
      
      await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          title, 
          messages: currentMessages,
          categoryId: currentCategory?.id || null
        })
      });
    } catch (error) {
      console.error("Failed to save session:", error);
    }
  };

  const deleteSession = async (id: string) => {
    try {
      const res = await fetch(`/api/sessions/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setSessions(prev => prev.filter(s => s.id !== id));
        setDeleteConfirmId(null);
      }
    } catch (error) {
      console.error("Failed to delete session:", error);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (text: string = input) => {
    if (!text.trim() || isLoading) return;

    const userMessage: Message = { role: 'user', content: text };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const chatHistory = messages.map(msg => ({
        role: msg.role,
        parts: [{ text: msg.content }]
      }));

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: [...chatHistory, { role: 'user', parts: [{ text }] }],
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.7,
        }
      });

      const modelMessage: Message = { 
        role: 'model', 
        content: response.text || "죄송합니다. 답변을 생성하는 중에 문제가 발생했습니다." 
      };
      setMessages(prev => [...prev, modelMessage]);
    } catch (error) {
      console.error("Gemini Error:", error);
      setMessages(prev => [...prev, { 
        role: 'model', 
        content: "연결에 문제가 발생했습니다. 잠시 후 다시 시도해 주세요." 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const startChatWithCategory = (category: Category) => {
    setMessages([]);
    setCurrentCategory(category);
    setView('chat');
  };

  return (
    <div className="min-h-screen bg-[#FDFCF8] text-[#3A3A30] font-sans selection:bg-[#E5E1D1]">
      <AnimatePresence mode="wait">
        {view === 'landing' ? (
          <motion.div
            key="landing"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="max-w-md mx-auto px-6 py-12 flex flex-col min-h-screen"
          >
            <header className="mb-12 text-center">
              <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="w-16 h-16 bg-[#5A5A40] rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-[#5A5A40]/20"
              >
                <Coffee className="text-white w-8 h-8" />
              </motion.div>
              <h1 className="text-3xl font-bold tracking-tight mb-2">교사 마음 쉼터</h1>
              <p className="text-[#7A7A60] text-sm leading-relaxed">
                선생님의 오늘 하루는 어떠셨나요?<br />
                지친 마음을 나누고 따뜻한 조언을 얻어보세요.
              </p>
            </header>

            <section className="space-y-4 flex-grow">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-[#9A9A80] mb-4">고민 카테고리</h2>
              <div className="grid gap-4">
                <div className="grid grid-cols-2 gap-4 mb-2">
                  <motion.button
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 }}
                    onClick={() => setView('history')}
                    className="flex flex-col items-center p-4 bg-white border border-[#E5E1D1] rounded-2xl hover:border-[#5A5A40] hover:shadow-md transition-all group text-center"
                  >
                    <div className="w-10 h-10 bg-[#F5F5F0] rounded-xl flex items-center justify-center mb-2 group-hover:bg-[#5A5A40] group-hover:text-white transition-colors">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <h3 className="font-semibold text-xs">상담 기록</h3>
                  </motion.button>

                  <motion.button
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 }}
                    onClick={() => setView('dashboard')}
                    className="flex flex-col items-center p-4 bg-white border border-[#E5E1D1] rounded-2xl hover:border-[#5A5A40] hover:shadow-md transition-all group text-center"
                  >
                    <div className="w-10 h-10 bg-[#F5F5F0] rounded-xl flex items-center justify-center mb-2 group-hover:bg-[#5A5A40] group-hover:text-white transition-colors">
                      <BarChart3 className="w-5 h-5" />
                    </div>
                    <h3 className="font-semibold text-xs">상담 통계</h3>
                  </motion.button>
                </div>

                {CATEGORIES.map((cat, idx) => (
                  <motion.button
                    key={cat.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 * idx + 0.3 }}
                    onClick={() => startChatWithCategory(cat)}
                    className="flex items-center p-4 bg-white border border-[#E5E1D1] rounded-2xl hover:border-[#5A5A40] hover:shadow-md transition-all group text-left"
                  >
                    <div className="w-10 h-10 bg-[#F5F5F0] rounded-xl flex items-center justify-center mr-4 group-hover:bg-[#5A5A40] group-hover:text-white transition-colors">
                      {cat.icon}
                    </div>
                    <div className="flex-grow">
                      <h3 className="font-semibold text-sm">{cat.title}</h3>
                      <p className="text-xs text-[#9A9A80]">{cat.description}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#C5C1B1]" />
                  </motion.button>
                ))}
              </div>
            </section>

            <footer className="mt-12">
              <button
                onClick={() => {
                  setMessages([]);
                  setCurrentCategory(null);
                  setView('chat');
                }}
                className="w-full py-4 bg-[#5A5A40] text-white rounded-2xl font-semibold shadow-xl shadow-[#5A5A40]/30 hover:bg-[#4A4A30] transition-all flex items-center justify-center gap-2"
              >
                <MessageSquare className="w-5 h-5" />
                멘토와 대화 시작하기
              </button>
              <div className="mt-6 flex items-center justify-center gap-4 text-[10px] text-[#9A9A80] uppercase tracking-widest">
                <span className="flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> 익명 보장</span>
                <span className="flex items-center gap-1"><Sparkles className="w-3 h-3" /> AI 멘토링</span>
              </div>
            </footer>
          </motion.div>
        ) : view === 'dashboard' ? (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-md mx-auto px-6 py-12 flex flex-col min-h-screen"
          >
            <header className="mb-8 flex items-center gap-4">
              <button 
                onClick={() => setView('landing')}
                className="p-2 hover:bg-[#F5F5F0] rounded-full transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="text-2xl font-bold tracking-tight">상담 통계</h1>
            </header>

            <div className="space-y-8">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-[#E5E1D1] shadow-sm">
                  <p className="text-[10px] text-[#9A9A80] uppercase tracking-wider mb-1">전체 상담</p>
                  <p className="text-2xl font-bold text-[#5A5A40]">{sessions.length}</p>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#E5E1D1] shadow-sm">
                  <p className="text-[10px] text-[#9A9A80] uppercase tracking-wider mb-1">최근 상담</p>
                  <p className="text-sm font-medium truncate">
                    {sessions.length > 0 ? sessions[0].title : '-'}
                  </p>
                </div>
              </div>

              {/* Chart Section */}
              <div className="bg-white p-6 rounded-3xl border border-[#E5E1D1] shadow-sm">
                <h3 className="text-sm font-bold mb-6 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#5A5A40]" />
                  분야별 상담 분포
                </h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={CATEGORIES.map(cat => ({
                        name: cat.title,
                        count: sessions.filter(s => s.categoryId === cat.id).length
                      }))}
                      layout="vertical"
                      margin={{ left: 0, right: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F5F5F0" />
                      <XAxis type="number" hide />
                      <YAxis 
                        dataKey="name" 
                        type="category" 
                        axisLine={false} 
                        tickLine={false} 
                        width={80}
                        tick={{ fontSize: 11, fill: '#7A7A60' }}
                      />
                      <Tooltip 
                        cursor={{ fill: '#FDFCF8' }}
                        contentStyle={{ 
                          borderRadius: '12px', 
                          border: '1px solid #E5E1D1',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                          fontSize: '12px'
                        }}
                      />
                      <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20}>
                        {CATEGORIES.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={['#5A5A40', '#7A7A60', '#9A9A80', '#B5B1A1'][index % 4]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Pie Chart Section */}
              <div className="bg-white p-6 rounded-3xl border border-[#E5E1D1] shadow-sm">
                <h3 className="text-sm font-bold mb-6 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#5A5A40]" />
                  고민 비중
                </h3>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={CATEGORIES.map(cat => ({
                          name: cat.title,
                          value: sessions.filter(s => s.categoryId === cat.id).length
                        })).filter(d => d.value > 0)}
                        innerRadius={40}
                        outerRadius={60}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {CATEGORIES.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={['#5A5A40', '#7A7A60', '#9A9A80', '#B5B1A1'][index % 4]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-4">
                  {CATEGORIES.map((cat, index) => (
                    <div key={cat.id} className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: ['#5A5A40', '#7A7A60', '#9A9A80', '#B5B1A1'][index % 4] }} />
                      <span className="text-[10px] text-[#7A7A60]">{cat.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        ) : view === 'history' ? (
          <motion.div
            key="history"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-md mx-auto px-6 py-12 flex flex-col min-h-screen"
          >
            <header className="mb-8 flex items-center gap-4">
              <button 
                onClick={() => setView('landing')}
                className="p-2 hover:bg-[#F5F5F0] rounded-full transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="text-2xl font-bold tracking-tight">상담 기록</h1>
            </header>

            <div className="space-y-4 flex-grow">
              {sessions.length === 0 ? (
                <div className="text-center py-20 text-[#9A9A80]">
                  <p>아직 저장된 상담 기록이 없습니다.</p>
                </div>
              ) : (
                sessions.map((session) => (
                  <div key={session.id} className="relative group">
                    <button
                      onClick={() => {
                        setMessages(session.messages);
                        setCurrentCategory(null);
                        setView('chat');
                      }}
                      className="w-full p-4 bg-white border border-[#E5E1D1] rounded-2xl hover:border-[#5A5A40] hover:shadow-md transition-all text-left pr-12"
                    >
                      <h3 className="font-semibold text-sm mb-1 truncate">{session.title}</h3>
                      <p className="text-[10px] text-[#9A9A80]">
                        {new Date(session.date).toLocaleString('ko-KR')}
                      </p>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirmId(session.id);
                      }}
                      className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-[#C5C1B1] hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                      title="삭제"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="chat"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col h-screen max-w-2xl mx-auto bg-white shadow-2xl"
          >
            {/* Chat Header */}
            <header className="px-4 py-3 border-b border-[#F5F5F0] bg-white/80 backdrop-blur-md sticky top-0 z-10">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => {
                      saveSession(messages);
                      setView('landing');
                      setMessages([]);
                      setCurrentCategory(null);
                    }}
                    className="p-2 hover:bg-[#F5F5F0] rounded-full transition-colors"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#5A5A40] rounded-full flex items-center justify-center text-white shadow-inner">
                      <User className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="font-bold text-sm">선배 교사 멘토</h2>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                        <span className="text-[10px] text-[#9A9A80] font-medium uppercase tracking-wider">상담 가능</span>
                      </div>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => saveSession(messages)}
                  className="text-xs font-semibold text-[#5A5A40] px-3 py-1.5 border border-[#5A5A40] rounded-lg hover:bg-[#5A5A40] hover:text-white transition-all"
                >
                  저장하기
                </button>
              </div>
              
              {currentCategory && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-2 p-3 bg-[#FDFCF8] border border-[#E5E1D1] rounded-xl flex items-start gap-3"
                >
                  <div className="p-2 bg-white rounded-lg text-[#5A5A40] shadow-sm">
                    {currentCategory.icon}
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-[#5A5A40]">{currentCategory.title}</h3>
                    <p className="text-[10px] text-[#9A9A80] leading-tight mt-0.5">{currentCategory.description}</p>
                  </div>
                </motion.div>
              )}
            </header>

            {/* Chat Messages */}
            <main className="flex-grow overflow-y-auto p-4 space-y-6 bg-[#FDFCF8]">
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-center px-8">
                  <div className="w-16 h-16 bg-[#F5F5F0] rounded-full flex items-center justify-center mb-4">
                    <Sparkles className="w-8 h-8 text-[#5A5A40]" />
                  </div>
                  <h3 className="font-bold mb-2">무엇이든 말씀해 주세요</h3>
                  <p className="text-sm text-[#9A9A80] leading-relaxed">
                    오늘 학교에서 있었던 일, 마음속에 담아둔 고민들...<br />
                    제가 귀 기울여 듣고 지혜를 나누어 드릴게요.
                  </p>
                </div>
              )}
              {messages.map((msg, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                    msg.role === 'user' 
                      ? 'bg-[#5A5A40] text-white rounded-tr-none shadow-lg shadow-[#5A5A40]/10' 
                      : 'bg-white border border-[#E5E1D1] text-[#3A3A30] rounded-tl-none shadow-sm'
                  }`}>
                    <div className="markdown-body">
                      <Markdown>{msg.content}</Markdown>
                    </div>
                  </div>
                </motion.div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-[#E5E1D1] px-4 py-3 rounded-2xl rounded-tl-none shadow-sm">
                    <div className="flex gap-1">
                      <span className="w-1.5 h-1.5 bg-[#9A9A80] rounded-full animate-bounce" />
                      <span className="w-1.5 h-1.5 bg-[#9A9A80] rounded-full animate-bounce [animation-delay:0.2s]" />
                      <span className="w-1.5 h-1.5 bg-[#9A9A80] rounded-full animate-bounce [animation-delay:0.4s]" />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </main>

            {/* Chat Input */}
            <footer className="p-4 bg-white border-t border-[#F5F5F0]">
              <form 
                onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
                className="relative flex items-center"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="고민을 입력해 주세요..."
                  className="w-full pl-4 pr-12 py-3 bg-[#F5F5F0] border-none rounded-2xl text-sm focus:ring-2 focus:ring-[#5A5A40] transition-all outline-none"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className="absolute right-2 p-2 bg-[#5A5A40] text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#4A4A30] transition-all"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
              <p className="text-[10px] text-center mt-3 text-[#C5C1B1]">
                AI 멘토의 조언은 참고용이며, 심각한 고민은 전문 상담사와 상의하세요.
              </p>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Custom Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white rounded-3xl p-6 max-w-xs w-full shadow-2xl"
            >
              <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mb-4 mx-auto">
                <Trash2 className="w-6 h-6 text-red-500" />
              </div>
              <h3 className="text-lg font-bold text-center mb-2">상담 기록 삭제</h3>
              <p className="text-sm text-[#9A9A80] text-center mb-6">
                이 상담 기록을 정말 삭제하시겠습니까?<br />삭제된 기록은 복구할 수 없습니다.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="flex-1 py-3 bg-[#F5F5F0] text-[#3A3A30] rounded-xl font-semibold text-sm hover:bg-[#E5E1D1] transition-colors"
                >
                  취소
                </button>
                <button
                  onClick={() => deleteSession(deleteConfirmId)}
                  className="flex-1 py-3 bg-red-500 text-white rounded-xl font-semibold text-sm hover:bg-red-600 transition-colors shadow-lg shadow-red-500/20"
                >
                  삭제하기
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

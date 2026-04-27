/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  Film, 
  Zap, 
  Send, 
  Copy, 
  Plus, 
  Minus, 
  Languages, 
  Volume2, 
  Sun, 
  Target, 
  Check, 
  AlertCircle,
  ChevronRight,
  MoveHorizontal,
  LayoutGrid,
  Shield,
  Sword,
  Clock,
  Smile,
  Crosshair,
  ExternalLink,
  LogOut,
  Coffee,
  DollarSign,
  ShoppingCart,
  Home,
  MessageCircle,
  ChefHat,
  Utensils,
  Fish,
  Flame,
  IceCream,
  Pizza,
  Soup,
  Snail,
  Apple,
  MapPin,
  Key,
  X,
  Video,
  Upload,
  Scan,
  RefreshCw,
  Wand2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type } from "@google/genai";

// --- CONFIG & CONSTANTS ---
const MODEL_NAME = "gemini-3-flash-preview";

const MODULES = [
  { id: 'action', label: 'Hành Động', icon: Sword },
  { id: 'comedy', label: 'Hài Hước', icon: Smile },
  { id: 'mukbang', label: 'Mukbang ASMR', icon: Utensils },
  { id: 'video_clone', label: 'Sao chép Video', icon: Video },
] as const;

type ModuleType = typeof MODULES[number]['id'];

const THEMES: Record<ModuleType, {id: string, label: string, icon: any}[]> = {
  action: [
    { id: 'default', label: 'Mặc định', icon: Zap },
    { id: 'ancient', label: 'Cổ trang', icon: Sword },
    { id: 'time_travel', label: 'Xuyên không', icon: Clock },
    { id: 'prison', label: 'Trong tù', icon: Shield },
    { id: 'prison_karma', label: 'Trong tù (Karma/Justice)', icon: Shield },
    { id: 'revenge', label: 'Báo thù', icon: Target },
    { id: 'revenge_karma', label: 'Báo thù (Karma/Justice)', icon: Target },
    { id: 'rescue', label: 'Giải cứu', icon: Sparkles },
    { id: 'survival', label: 'Sinh tồn', icon: AlertCircle },
    { id: 'spy', label: 'Gián điệp', icon: Target },
    { id: 'scifi', label: 'Viễn tưởng', icon: Film },
    { id: 'assassin_couple', label: 'Vợ chồng sát thủ', icon: Crosshair },
  ],
  comedy: [
    { id: 'default', label: 'Mặc định', icon: Smile },
    { id: 'couple_dialogue', label: 'Đối thoại', icon: MessageCircle },
    { id: 'daily_life', label: 'Đời thường', icon: Coffee },
    { id: 'jealousy', label: 'Ghen tuông', icon: AlertCircle },
    { id: 'secret_money', label: 'Giấu quỹ đen', icon: DollarSign },
    { id: 'shopping', label: 'Đi siêu thị', icon: ShoppingCart },
    { id: 'chores', label: 'Việc nhà', icon: Home },
    { id: 'cooking', label: 'Nấu ăn', icon: ChefHat },
  ],
  mukbang: [
    { id: 'default', label: 'Mặc định', icon: Utensils },
    { id: 'seafood', label: 'Hải sản khổng lồ', icon: Fish },
    { id: 'spicy', label: 'Đồ ăn siêu cay', icon: Flame },
    { id: 'dessert', label: 'Đồ ngọt ngập tràn', icon: IceCream },
    { id: 'fastfood', label: 'Gà rán & Pizza', icon: Pizza },
    { id: 'noodles', label: 'Mì cay & Canh sườn', icon: Soup },
    { id: 'snails', label: 'Ốc các loại', icon: Snail },
    { id: 'fruits', label: 'Trái cây', icon: Apple },
    { id: 'specialties', label: 'Đặc sản vùng miền (Việt Nam)', icon: MapPin },
  ],
  video_clone: [
    { id: 'default', label: 'Mặc định', icon: Video },
  ]
};

interface GeneratedPrompt {
  id: number;
  vi_prompt: string;
  en_prompt: string;
  cn_prompt: string;
  tags: string[];
}

// Component for auto-resizing textarea
const AutoResizeTextarea = ({ 
  value, 
  onChange, 
  placeholder, 
  className,
  disabled = false
}: { 
  value: string; 
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void; 
  placeholder: string; 
  className: string;
  disabled?: boolean;
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [value]);

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={`${className} overflow-hidden resize-none transition-all duration-200`}
      rows={1}
      disabled={disabled}
    />
  );
};

function MainAppInner({ 
  moduleType, 
  onSwitchModule, 
  apiKeys, 
  onLogout, 
  onUpdateApiKeys 
}: { 
  moduleType: ModuleType, 
  onSwitchModule: (m: ModuleType) => void, 
  apiKeys: string[], 
  onLogout: () => void, 
  onUpdateApiKeys: (keys: string[]) => void 
}) {
  const activeModule = moduleType;
  const [idea, setIdea] = useState(() => localStorage.getItem(`nam_app_${moduleType}_idea`) || "");
  const [isIdeaExpanded, setIsIdeaExpanded] = useState(false);
  const [selectedTheme, setSelectedTheme] = useState(() => localStorage.getItem(`nam_app_${moduleType}_theme`) || THEMES[moduleType][0].id);
  const [totalDuration, setTotalDuration] = useState(() => Number(localStorage.getItem(`nam_app_${moduleType}_duration`)) || 12);
  const [loading, setLoading] = useState(false);
  const [generatedPrompts, setGeneratedPrompts] = useState<GeneratedPrompt[]>(() => {
    const saved = localStorage.getItem(`nam_app_${moduleType}_prompts`);
    return saved ? JSON.parse(saved) : [];
  });
  const [error, setError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<Record<string, boolean>>({});

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [keysInput, setKeysInput] = useState("");

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoAnalysis, setVideoAnalysis] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [charAGender, setCharAGender] = useState<'Nam' | 'Nữ'>(() => (localStorage.getItem(`nam_app_${moduleType}_charA`) as 'Nam' | 'Nữ') || 'Nam');
  const [charBGender, setCharBGender] = useState<'Nữ' | 'Nam'>(() => (localStorage.getItem(`nam_app_${moduleType}_charB`) as 'Nữ' | 'Nam') || 'Nữ');
  const [outfitStyle, setOutfitStyle] = useState<'default' | 'cameo'>(() => (localStorage.getItem(`nam_app_${moduleType}_outfit`) as 'default' | 'cameo') || 'default');

  // Persistence effects
  useEffect(() => { localStorage.setItem(`nam_app_${moduleType}_idea`, idea); }, [idea, moduleType]);
  useEffect(() => { localStorage.setItem(`nam_app_${moduleType}_theme`, selectedTheme); }, [selectedTheme, moduleType]);
  useEffect(() => { localStorage.setItem(`nam_app_${moduleType}_duration`, String(totalDuration)); }, [totalDuration, moduleType]);
  useEffect(() => { localStorage.setItem(`nam_app_${moduleType}_prompts`, JSON.stringify(generatedPrompts)); }, [generatedPrompts, moduleType]);
  useEffect(() => { localStorage.setItem(`nam_app_${moduleType}_charA`, charAGender); }, [charAGender, moduleType]);
  useEffect(() => { localStorage.setItem(`nam_app_${moduleType}_charB`, charBGender); }, [charBGender, moduleType]);
  useEffect(() => { localStorage.setItem(`nam_app_${moduleType}_outfit`, outfitStyle); }, [outfitStyle, moduleType]);

  const episodesCount = activeModule === 'video_clone' ? Math.max(1, Math.ceil(videoDuration / 12)) : Math.ceil(totalDuration / 12);
  const currentKeyIndexRef = useRef(0);
  const originalViTextRef = useRef<string>("");

  const handleThemeChange = (themeId: string) => {
    setSelectedTheme(themeId);
    setIdea("");
    setGeneratedPrompts([]);
    setVideoFile(null);
    setVideoPreviewUrl(null);
    setVideoDuration(0);
    setVideoAnalysis("");
  };

  const handleResetApp = () => {
    if (window.confirm("Bạn có chắc chắn muốn làm mới toàn bộ ứng dụng? Thao tác này sẽ xóa mọi dữ liệu (trừ API Key).")) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('nam_app_') && !key.startsWith('nam_app_keys') && !key.startsWith('nam_app_auth')) {
              keysToRemove.push(key);
          }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
      window.location.reload();
    }
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
       if (file.size > 20 * 1024 * 1024) {
           setError("Kích thước video không được vượt quá 20MB.");
           return;
       }
       setVideoFile(file);
       setVideoPreviewUrl(URL.createObjectURL(file));
       setVideoAnalysis("");
       setGeneratedPrompts([]);
       setVideoDuration(0);
    }
  };

  const analyzeVideo = async () => {
    if (!videoFile) return;
    setAnalyzing(true);
    setError(null);
    try {
      const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = () => {
              const result = reader.result as string;
              resolve(result.split(',')[1]);
          };
          reader.onerror = error => reject(error);
      });
      const base64Data = await toBase64(videoFile);
      const response = await generateContentWithRotation({
          model: MODEL_NAME,
          contents: [
              { inlineData: { data: base64Data, mimeType: videoFile.type } },
              `Phân tích video (${videoDuration.toFixed(1)}s):
1. Diễn biến
2. Thoại (nếu có)
3. Bối cảnh, không gian, thời điểm
4. Góc máy
5. Nhân vật, trang phục
6. Hành động chi tiết từng giây.`
          ],
          config: {
              systemInstruction: "Chuyên gia phân tích video. Ngắn gọn, chi tiết.",
              temperature: 0.4
          }
      });
      setVideoAnalysis(response.text || "");
    } catch (err: any) {
      console.error("Analysis Error:", err);
      setError(err.message || "Lỗi khi phân tích video. Video có thể quá lớn đối với API.");
    } finally {
      setAnalyzing(false);
    }
  };

  const openSettings = () => {
     setKeysInput(apiKeys.join('\n'));
     setIsSettingsOpen(true);
  };

  const saveSettings = () => {
     const keys = keysInput.split('\n').map(k => k.trim()).filter(k => k.length > 0);
     if (keys.length === 0) {
       alert("Vui lòng nhập ít nhất 1 API Key.");
       return;
     }
     onUpdateApiKeys(keys);
     setIsSettingsOpen(false);
  };

  const generateContentWithRotation = async (params: any) => {
    if (apiKeys.length === 0) throw new Error("Không có API Key nào được cung cấp.");
    
    let startIndex = currentKeyIndexRef.current;
    
    for (let i = 0; i < apiKeys.length; i++) {
       const indexToTry = (startIndex + i) % apiKeys.length;
       try {
         const tempAi = new GoogleGenAI({ apiKey: apiKeys[indexToTry] });
         const response = await tempAi.models.generateContent(params);
         currentKeyIndexRef.current = indexToTry;
         return response;
       } catch (error: any) {
         console.warn(`API Key at index ${indexToTry} failed:`, error);
         if (i === apiKeys.length - 1) {
            throw error;
         }
       }
    }
    throw new Error("Tất cả API Key đều lỗi hoặc hết hạn.");
  };

  const suggestIdea = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    const themeLabel = THEMES[activeModule].find(t => t.id === selectedTheme)?.label || "Mặc định";
    
    let ideaPrompt = "";
    let sysPrompt = "";

    if (activeModule === 'action') {
      ideaPrompt = `Kịch bản võ thuật "${themeLabel}", main NAM. Bối cảnh (Location) phải cực kỳ bám sát và giới hạn TRONG chủ đề "${themeLabel}" (vd: chủ đề Trong tù thì chỉ ở phòng giam, nhà ăn tù, hành lang tù...). Đòn đánh đẹp. Output: text thuần.`;
      sysPrompt = "Biên kịch võ thuật. Tiếng Việt.";
    } else if (activeModule === 'comedy') {
      ideaPrompt = `Hài vợ chồng "${themeLabel}" (no action). Bối cảnh (Location) phải cực kỳ bám sát và giới hạn TRONG chủ đề "${themeLabel}". Đời thường, bá đạo. Chồng NAM, vợ THƯ. Output: text thuần.`;
      sysPrompt = "Biên kịch hài. Tiếng Việt.";
    } else {
      ideaPrompt = `Mukbang ASMR "${themeLabel}", NAM & THƯ. Bối cảnh (Location) phải cực kỳ bám sát và giới hạn TRONG chủ đề "${themeLabel}". Đồ ăn ngon, ASMR chuẩn, no thoại. Output: text thuần.`;
      sysPrompt = "Biên kịch Mukbang. Tiếng Việt.";
    }

    try {
      const response = await generateContentWithRotation({
        model: MODEL_NAME,
        contents: ideaPrompt,
        config: {
          systemInstruction: sysPrompt,
          temperature: 0.8,
        }
      });
      const result = response.text || "";
      setIdea(result.replace(/[*#]/g, '').trim());
    } catch (err) {
      console.error("Gemini Error:", err);
      setError("Không thể kết nối với AI để gợi ý ý tưởng.");
    } finally {
      setLoading(false);
    }
  };

  const generateFullPrompts = async () => {
    if (activeModule === 'video_clone') {
       if (!videoAnalysis) {
          setError("Vui lòng phân tích video trước khi tạo prompt.");
          return;
       }
    } else {
       if (!idea.trim()) {
          setError("Vui lòng nhập ý tưởng kịch bản.");
          return;
       }
    }
    setLoading(true);
    setError(null);

    const themeLabel = THEMES[activeModule].find(t => t.id === selectedTheme)?.label || "Mặc định";
    
    let taskDesc = "";
    let actionDesc = "";
    let mainCharacters = "";
    let outfitDesc = "";
    let dialogDesc = "";
    let userPrompt = "";

    const formatGender = (gender: 'Nam' | 'Nữ') => gender === 'Nam' ? 'Male' : 'Female';

    if (activeModule === 'action') {
      taskDesc = `Continuous martial arts, theme "${themeLabel}"`;
      actionDesc = `Action: [0-4s, 4-8s, 8-12s choreography]`;
      mainCharacters = `NAM (${formatGender(charAGender)})`;
      outfitDesc = `NAM: ${outfitStyle === 'cameo' ? 'Trang phục Cameo Gốc' : '[outfit]'}`;
      dialogDesc = "Dialog: [Vietnamese only]";
      userPrompt = `Make ${totalDuration}s fight (${episodesCount} parts). Idea: "${idea}". Protagonist: NAM. Flow perfectly.`;
    } else if (activeModule === 'comedy') {
      taskDesc = `Continuous comedic husband-wife scene, theme "${themeLabel}"`;
      actionDesc = `Action: [0-4s, 4-8s, 8-12s comedic expressions]`;
      mainCharacters = `NAM (${formatGender(charAGender)} Husband), THƯ (${formatGender(charBGender)} Wife)`;
      outfitDesc = `NAM, THƯ: ${outfitStyle === 'cameo' ? 'Trang phục Cameo Gốc' : '[outfit]'}`;
      dialogDesc = "Dialog: [Vietnamese only]";
      userPrompt = `Make ${totalDuration}s comedy (${episodesCount} parts). Idea: "${idea}". Leads: NAM, THƯ. Flow perfectly.`;
    } else if (activeModule === 'mukbang') {
      taskDesc = `Continuous ASMR Mukbang, theme "${themeLabel}"`;
      actionDesc = `Action: [0-4s, 4-8s, 8-12s ASMR eating]`;
      mainCharacters = `NAM (${formatGender(charAGender)}), THƯ (${formatGender(charBGender)})`;
      outfitDesc = `NAM, THƯ: ${outfitStyle === 'cameo' ? 'Trang phục Cameo Gốc' : '[outfit]'}`;
      dialogDesc = "Dialog: [NONE. ASMR eating sounds only]";
      userPrompt = `Make ${totalDuration}s Mukbang (${episodesCount} parts). Idea: "${idea}". Leads: NAM, THƯ. Flow perfectly.`;
    } else {
      taskDesc = `Recreate analyzed video exactly`;
      actionDesc = `Action: [0-4s, 4-8s, 8-12s exact actions from analysis]`;
      mainCharacters = "[From analysis]";
      outfitDesc = "[Exact clothing from analysis]";
      dialogDesc = "Dialog: [Exact from analysis or NONE]";
      userPrompt = `Analysis (${Math.round(videoDuration)}s):\n${videoAnalysis}\n\nTask: Recreate scene (${episodesCount} parts, 12s max). Match perfectly.`;
    }

    const systemPrompt = `Jimeng Prompt Eng.
Task: ${taskDesc} (${episodesCount} parts, 12s each).
Characters: ${mainCharacters}.

RULES:
1. Exact same Location, Time, Style, Outfit, Lighting.
2. Next sequence starts where previous ends.
3. Keep Location, Time, Outfit, Lighting, SFX text very short and concise (reduce length by 1/3).
4. LOCATION MUST strictly match the theme "${themeLabel}" (e.g. Prison theme = inside prison cell, hallway, cafeteria).
5. 12s Prompt Format:
Location: [Short same - MUST MATCH THEME]
Time: [Short same]
Style: Cinematic 8k.
Outfit: ${outfitDesc} (Short)
Camera: track, stabilize, no cuts.
Lighting: [Short same]
SFX: [Short sounds]
${dialogDesc}
${actionDesc}
no text.

Format: JSON array.`;

    try {
      const response = await generateContentWithRotation({
        model: MODEL_NAME,
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.NUMBER },
                vi_prompt: { type: Type.STRING },
                en_prompt: { type: Type.STRING },
                cn_prompt: { type: Type.STRING },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ["id", "vi_prompt", "en_prompt", "cn_prompt", "tags"]
            }
          }
        }
      });

      const result = JSON.parse(response.text || "[]");
      setGeneratedPrompts(result);
    } catch (err) {
      console.error("Lỗi tạo prompt:", err);
      setError("Lỗi tạo prompt kịch bản. Thử lại sau.");
    } finally {
      setLoading(false);
    }
  };

  const handleViTextFocus = (text: string) => {
    originalViTextRef.current = text;
  };

  const handleViTextChange = (index: number, newViText: string) => {
    const updated = [...generatedPrompts];
    updated[index].vi_prompt = newViText;
    setGeneratedPrompts(updated);
  };

  const forceSyncPrompt = async (index: number, currentViText: string) => {
    if (loading) return;
    setLoading(true);
    try {
      const updated = [...generatedPrompts];
      const response = await generateContentWithRotation({
        model: MODEL_NAME,
        contents: `Tập ${updated[index].id} (NAM${activeModule !== 'action' ? ', THƯ' : ''}): "${currentViText}". Dịch Anh, Trung (chuẩn Jimeng).`,
        config: {
          systemInstruction: "Translate Jimeng prompt. Return JSON.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              en: { type: Type.STRING },
              cn: { type: Type.STRING }
            },
            required: ["en", "cn"]
          }
        }
      });

      const translated = JSON.parse(response.text || "{}");
      if (translated.en && translated.cn) {
        updated[index].en_prompt = translated.en;
        updated[index].cn_prompt = translated.cn;
        setGeneratedPrompts([...updated]);
        originalViTextRef.current = currentViText; // Update ref so onBlur doesn't trigger again if focused
      }
    } catch (e) {
      console.error("Sync translation error:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleViTextBlur = async (index: number, currentViText: string) => {
    if (originalViTextRef.current === currentViText) {
      return; 
    }
    
    setLoading(true);
    try {
      const updated = [...generatedPrompts];
      const response = await generateContentWithRotation({
        model: MODEL_NAME,
        contents: `Tập ${updated[index].id} (NAM${activeModule !== 'action' ? ', THƯ' : ''}): "${currentViText}". Dịch Anh, Trung (chuẩn Jimeng).`,
        config: {
          systemInstruction: "Translate Jimeng prompt. Return JSON.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              en: { type: Type.STRING },
              cn: { type: Type.STRING }
            },
            required: ["en", "cn"]
          }
        }
      });

      const translated = JSON.parse(response.text || "{}");
      if (translated.en && translated.cn) {
        updated[index].en_prompt = translated.en;
        updated[index].cn_prompt = translated.cn;
        setGeneratedPrompts([...updated]);
      }
    } catch (e) {
      console.error("Sync translation error:", e);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopyStatus({ ...copyStatus, [key]: true });
      setTimeout(() => {
        setCopyStatus(prev => ({ ...prev, [key]: false }));
      }, 3000);
    });
  };

  return (
    <div className="min-h-screen bg-[#050505] text-slate-100 p-4 md:p-8 pb-24 font-sans selection:bg-red-600/30">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12 border-b border-white/10 pb-8">
          <div className="flex items-center gap-5">
            <motion.div 
              initial={{ rotate: -20, scale: 0.8, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              className="bg-red-600 p-4 rounded-2xl shadow-[0_0_30px_rgba(220,38,38,0.4)]"
            >
              <Film size={36} className="text-white" />
            </motion.div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black tracking-tighter text-white uppercase italic leading-none">
                NAM PROMPT <span className="text-red-600">MASTER</span>
              </h1>
              <div className="flex items-center gap-2 mt-2">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                <p className="text-slate-500 text-[10px] font-black tracking-[0.4em] uppercase">Professional Continuity Engine</p>
              </div>
            </div>
          </div>
          
          <div className="flex bg-white/5 rounded-2xl p-2 border border-white/5 backdrop-blur-sm self-start md:self-center">
             <div className="px-4 py-2 text-center border-r border-white/10">
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Model</p>
                <p className="text-xs font-mono text-slate-300">GM-3-F</p>
             </div>
             <div className="px-4 py-2 text-center">
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Character</p>
                <p className="text-xs font-bold text-red-500">{activeModule === 'action' ? 'NAM' : activeModule === 'video_clone' ? 'Tùy biến' : 'NAM & THƯ'}</p>
             </div>
             <div className="px-4 flex items-center gap-4 border-l border-white/5 ml-2 pl-4">
                <button 
                  onClick={handleResetApp}
                  className="flex flex-col items-center gap-1.5 text-[9px] font-bold text-slate-500 uppercase tracking-widest hover:text-white transition-colors"
                >
                  <RefreshCw size={14} />
                  Làm mới
                </button>
                <button 
                  onClick={openSettings}
                  className="flex flex-col items-center gap-1.5 text-[9px] font-bold text-slate-500 uppercase tracking-widest hover:text-white transition-colors"
                >
                  <Key size={14} />
                  API Key
                </button>
                <button 
                  onClick={onLogout}
                  className="flex flex-col items-center gap-1.5 text-[9px] font-bold text-slate-500 uppercase tracking-widest hover:text-white transition-colors"
                >
                  <LogOut size={14} />
                  Thoát
                </button>
             </div>
          </div>
        </header>

        {/* Module Selector */}
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="mb-8"
        >
          <div className="flex gap-4 p-2 bg-[#0c0c0c] rounded-[2rem] border border-white/5 shadow-inner">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              const isActive = activeModule === mod.id;
              return (
                <button
                  key={mod.id}
                  onClick={() => {
                    onSwitchModule(mod.id);
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-full font-black uppercase text-sm tracking-wider transition-all duration-300 ${
                    isActive 
                      ? 'bg-red-600 text-white shadow-[0_10px_20px_rgba(220,38,38,0.2)]'
                      : 'text-slate-500 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon size={18} className={isActive ? "text-white" : "text-slate-600"} />
                  {mod.label}
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Theme Selector (Hidden for Video Clone) */}
        {activeModule !== 'video_clone' && (
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="mb-8 bg-[#0c0c0c] border border-white/5 p-6 rounded-[2rem] shadow-sm"
          >
          <div className="flex items-center gap-2 mb-4 px-2">
            <LayoutGrid size={16} className="text-red-600" />
            <h2 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
              Chọn chủ đề {activeModule === 'action' ? 'hành động' : activeModule === 'comedy' ? 'hài hước' : 'mukbang ASMR'}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {THEMES[activeModule].map((theme) => {
              const Icon = theme.icon;
              const isActive = selectedTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  onClick={() => handleThemeChange(theme.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-[10px] font-black uppercase tracking-wider transition-all duration-300 ${
                    isActive 
                      ? "bg-red-600 border-red-500 text-white shadow-[0_10px_20px_rgba(220,38,38,0.2)]" 
                      : "bg-white/5 border-white/5 text-slate-500 hover:bg-white/10 hover:border-white/10"
                  }`}
                >
                  <Icon size={14} className={isActive ? "text-white" : "text-slate-600"} />
                  {theme.label}
                </button>
              );
            })}
          </div>
        </motion.div>
        )}

        {/* Dynamic Control Panel */}
        {activeModule === 'video_clone' ? (
          <motion.div 
             initial={{ y: 20, opacity: 0 }}
             animate={{ y: 0, opacity: 1 }}
             className="bg-[#0c0c0c] border border-white/5 rounded-[2.5rem] p-6 md:p-10 mb-12 shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative overflow-hidden group"
          >
             <div className="absolute top-0 right-0 w-64 h-64 bg-red-600/5 blur-[100px] pointer-events-none" />
             
             <div className="relative z-10 flex flex-col gap-6">
               <div className="flex items-center gap-2 mb-2">
                  <Video size={20} className="text-red-600" />
                  <h2 className="text-sm font-black text-white uppercase tracking-widest">Tải Video Mẫu & Phân Tích</h2>
               </div>
               
               <input 
                  type="file" 
                  ref={fileInputRef} 
                  accept="video/mp4,video/webm,video/quicktime" 
                  className="hidden" 
                  onChange={handleVideoUpload} 
               />
               
               {!videoFile ? (
                  <button 
                     onClick={() => fileInputRef.current?.click()}
                     className="w-full flex flex-col items-center justify-center p-12 border-2 border-dashed border-white/10 rounded-3xl hover:border-red-500/50 hover:bg-white/5 transition-colors gap-4"
                  >
                     <Upload size={40} className="text-slate-500" />
                     <div className="text-center">
                        <p className="text-white font-bold mb-1">Click để tải video lên</p>
                        <p className="text-slate-500 text-xs">MPEG, MP4, WEBM (Tối đa 20MB)</p>
                     </div>
                  </button>
               ) : (
                  <div className="space-y-6">
                     <div className="relative rounded-2xl overflow-hidden bg-black/50 border border-white/10 aspect-video flex items-center justify-center">
                        <video 
                           src={videoPreviewUrl!} 
                           controls 
                           className="max-h-full max-w-full"
                           onLoadedMetadata={(e) => setVideoDuration(e.currentTarget.duration)}
                        />
                        <button 
                           onClick={() => {
                              setVideoFile(null);
                              setVideoPreviewUrl(null);
                              setVideoAnalysis("");
                              setVideoDuration(0);
                           }}
                           className="absolute top-4 right-4 bg-black/80 hover:bg-red-600 text-white p-2 rounded-full transition-colors"
                        >
                           <X size={16} />
                        </button>
                     </div>
                     
                     {!videoAnalysis && (
                        <button
                           onClick={analyzeVideo}
                           disabled={analyzing}
                           className="w-full h-[72px] bg-red-600 hover:bg-red-500 text-white font-black rounded-2xl uppercase tracking-[0.2em] transition-all shadow-[0_10px_20px_rgba(220,38,38,0.2)] disabled:opacity-50 flex items-center justify-center gap-4 text-sm md:text-base"
                        >
                           {analyzing ? (
                              <>
                                <Scan size={20} className="animate-spin" />
                                Đang phân tích AI...
                              </>
                           ) : (
                              <>
                                <Scan size={20} />
                                AI Phân Tích Video
                              </>
                           )}
                        </button>
                     )}
                  </div>
               )}
               
               {videoAnalysis && (
                  <motion.div initial={{opacity: 0, y: 10}} animate={{opacity: 1, y: 0}} className="space-y-6 mt-2 pt-6 border-t border-white/5">
                     <div className="flex justify-between items-center">
                        <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Kết quả phân tích</h3>
                        <span className="text-[10px] font-black text-red-500/80 bg-red-500/10 px-3 py-1.5 rounded-lg border border-red-500/20 uppercase tracking-widest">
                           Thời lượng: {videoDuration.toFixed(1)}s = {episodesCount} Tập
                        </span>
                     </div>
                     <textarea 
                        value={videoAnalysis}
                        onChange={e => setVideoAnalysis(e.target.value)}
                        className="w-full h-48 bg-black/50 border border-white/5 rounded-2xl p-6 text-slate-300 text-sm focus:outline-none focus:border-red-500/50 shadow-inner"
                     />
                     <button
                        onClick={generateFullPrompts}
                        disabled={loading}
                        className="w-full h-[72px] bg-red-600 hover:bg-red-500 text-white font-black rounded-2xl uppercase tracking-[0.2em] transition-all shadow-[0_10px_20px_rgba(220,38,38,0.2)] flex items-center justify-center gap-4 text-sm md:text-base"
                     >
                        {loading ? (
                           <>
                              <Wand2 size={20} className="animate-spin" />
                              Đang múa bút...
                           </>
                        ) : (
                           <>
                              <Wand2 size={20} />
                              Tạo {episodesCount} Prompt Liên Tiếp
                           </>
                        )}
                     </button>
                  </motion.div>
               )}
             </div>
          </motion.div>
        ) : (
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="bg-[#0c0c0c] border border-white/5 rounded-[2.5rem] p-6 md:p-10 mb-12 shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative overflow-hidden group"
          >
          {/* Accent decoration */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-red-600/5 blur-[100px] pointer-events-none" />
          
          <div className="flex flex-col gap-8 relative z-10">
            <div 
              className="flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer group/header"
              onClick={() => setIsIdeaExpanded(!isIdeaExpanded)}
            >
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg transition-colors ${isIdeaExpanded ? 'bg-red-600/10' : 'bg-white/5'}`}>
                  <MoveHorizontal size={18} className={isIdeaExpanded ? 'text-red-600' : 'text-slate-500'} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    Kịch bản gốc
                    <span className="text-[9px] bg-white/10 px-2 py-0.5 rounded text-slate-400 font-normal ml-2">
                      {isIdeaExpanded ? "Thu gọn" : "Bấm xem toàn bộ"}
                    </span>
                    <ChevronRight 
                      size={16} 
                      className={`text-slate-600 transition-transform duration-300 ${isIdeaExpanded ? 'rotate-90' : ''}`} 
                    />
                  </h2>
                  {!isIdeaExpanded && idea && (
                    <p className="text-[10px] text-slate-500 truncate max-w-[200px] md:max-w-md italic mt-0.5">
                      {idea}
                    </p>
                  )}
                  {!idea && !isIdeaExpanded && <p className="text-[10px] text-slate-600 mt-0.5 uppercase tracking-wider">Chưa có kịch bản...</p>}
                </div>
              </div>
              
              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <button 
                  onClick={suggestIdea}
                  disabled={loading}
                  className="group/btn flex items-center gap-2 text-[9px] font-black text-white bg-white/5 hover:bg-white/10 px-5 py-2.5 rounded-full border border-white/10 transition-all uppercase tracking-wider"
                >
                  <Sparkles size={12} className="text-yellow-500 group-hover/btn:scale-110 transition-transform" /> 
                  Gợi ý
                </button>
              </div>
            </div>

            <AnimatePresence>
              {isIdeaExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0, marginBottom: 0 }}
                  animate={{ height: "auto", opacity: 1, marginBottom: 0 }}
                  exit={{ height: 0, opacity: 0, marginBottom: 0 }}
                  className="overflow-hidden"
                >
                  <div className="relative pt-2">
                    <AutoResizeTextarea
                      value={idea}
                      onChange={(e) => setIdea(e.target.value)}
                      placeholder="Ví dụ: Nam đối đầu với 10 sát thủ trong ngôi đền cổ giữa rừng mưa..."
                      className="w-full bg-black/50 border border-white/5 rounded-[1.5rem] p-6 min-h-[120px] focus:ring-2 focus:ring-red-600/50 focus:border-red-600/50 outline-none text-slate-200 transition-all text-sm font-medium leading-relaxed placeholder:text-slate-700 shadow-inner"
                      disabled={loading}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 pb-2 border-b border-white/5">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">Nhân vật NAM</label>
                <div className="flex gap-2">
                  <button onClick={() => setCharAGender('Nam')} className={`flex-1 py-3 text-xs font-bold rounded-xl transition-colors border p-2 ${charAGender === 'Nam' ? 'bg-red-600/20 text-red-500 border-red-500/50' : 'bg-black/40 text-slate-500 border-white/5 hover:bg-white/5'}`}>Nam</button>
                  <button onClick={() => setCharAGender('Nữ')} className={`flex-1 py-3 text-xs font-bold rounded-xl transition-colors border p-2 ${charAGender === 'Nữ' ? 'bg-red-600/20 text-red-500 border-red-500/50' : 'bg-black/40 text-slate-500 border-white/5 hover:bg-white/5'}`}>Nữ</button>
                </div>
              </div>
              {activeModule !== 'action' ? (
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">Nhân vật THƯ</label>
                  <div className="flex gap-2">
                    <button onClick={() => setCharBGender('Nam')} className={`flex-1 py-3 text-xs font-bold rounded-xl transition-colors border p-2 ${charBGender === 'Nam' ? 'bg-red-600/20 text-red-500 border-red-500/50' : 'bg-black/40 text-slate-500 border-white/5 hover:bg-white/5'}`}>Nam</button>
                    <button onClick={() => setCharBGender('Nữ')} className={`flex-1 py-3 text-xs font-bold rounded-xl transition-colors border p-2 ${charBGender === 'Nữ' ? 'bg-red-600/20 text-red-500 border-red-500/50' : 'bg-black/40 text-slate-500 border-white/5 hover:bg-white/5'}`}>Nữ</button>
                  </div>
                </div>
              ) : <div />}
              <div>
                 <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">Trang phục</label>
                 <div className="flex gap-2">
                     <button onClick={() => setOutfitStyle('default')} className={`flex-1 py-3 text-[10px] font-bold rounded-xl transition-colors border p-2 ${outfitStyle === 'default' ? 'bg-red-600/20 text-red-500 border-red-500/50' : 'bg-black/40 text-slate-500 border-white/5 hover:bg-white/5'}`}>Mặc định</button>
                     <button onClick={() => setOutfitStyle('cameo')} className={`flex-1 py-3 text-[10px] font-bold rounded-xl transition-colors border p-2 ${outfitStyle === 'cameo' ? 'bg-red-600/20 text-red-500 border-red-500/50' : 'bg-black/40 text-slate-500 border-white/5 hover:bg-white/5'}`}>Cameo Gốc</button>
                 </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-end mt-4">
              <div className="space-y-4">
                <div className="flex justify-between items-end px-2">
                  <div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Thời lượng video</span>
                    <span className="text-xs text-slate-600 italic">Jimeng khuyến nghị 12s cho mỗi tập phim</span>
                  </div>
                  <div className="text-right">
                    <span className="text-red-600 font-black text-xl">{totalDuration}s</span>
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter block whitespace-nowrap">{episodesCount} TẬP LIÊN TIẾP</span>
                  </div>
                </div>
                <div className="flex bg-black/40 rounded-3xl border border-white/5 p-2 gap-2">
                  <button 
                    onClick={() => setTotalDuration(Math.max(12, totalDuration - 12))} 
                    className="flex-1 py-5 hover:bg-white/5 rounded-2xl transition-all flex flex-col items-center gap-1 group/dec"
                    title="Giảm 12 giây"
                  >
                    <Minus size={20} className="group-hover/dec:scale-125 transition-transform" />
                    <span className="text-[9px] font-bold uppercase text-slate-500">- 12 Giây</span>
                  </button>
                  <button 
                    onClick={() => setTotalDuration(totalDuration + 12)} 
                    className="flex-1 py-5 hover:bg-red-600/10 rounded-2xl transition-all text-red-500 flex flex-col items-center gap-1 group/inc"
                    title="Thêm 12 giây"
                  >
                    <Plus size={20} className="group-hover/inc:scale-125 transition-transform" />
                    <span className="text-[9px] font-bold uppercase text-red-600/50 group-hover/inc:text-red-600">+ 12 Giây</span>
                  </button>
                </div>
              </div>

              <button 
                onClick={generateFullPrompts}
                disabled={loading || !idea}
                className="group relative w-full h-[72px] overflow-hidden rounded-2xl transition-all shadow-[0_20px_40px_-15px_rgba(220,38,38,0.3)]"
              >
                <div className="absolute inset-0 bg-red-600 group-hover:bg-red-500 group-disabled:bg-slate-900 transition-colors" />
                <div className="absolute inset-0 flex justify-center items-center gap-4 text-white z-10">
                  {loading ? (
                    <motion.div 
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      className="h-6 w-6 border-4 border-white/20 border-t-white rounded-full"
                    />
                  ) : (
                    <>
                      <Send size={20} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                      <span className="font-black uppercase tracking-[0.2em] text-sm md:text-base">Tạo Prompt</span>
                    </>
                  )}
                </div>
                {/* Button shine effect */}
                <div className="absolute top-0 -left-[100%] w-1/2 h-full bg-gradient-to-r from-transparent via-white/20 to-transparent skew-x-[-25deg] group-hover:animate-[shine_1.5s_infinite]" />
              </button>
            </div>
          </div>
        </motion.div>
        )}

        {/* Results Container */}
        <div className="space-y-16 mb-40">
          <AnimatePresence mode="popLayout">
            {generatedPrompts.map((item, idx) => (
              <motion.div 
                key={item.id} 
                initial={{ scale: 0.95, opacity: 0, y: 30 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                className="group/item bg-[#0a0a0a] border border-white/5 rounded-[3.5rem] overflow-hidden shadow-2xl relative"
              >
                {/* Phase Badge */}
                <div className="bg-[#141414] p-8 border-b border-white/5 flex flex-col md:flex-row justify-between items-center gap-6 px-12">
                  <div className="flex items-center gap-6">
                    <div className="relative">
                      <div className="absolute inset-0 bg-red-600 blur-xl opacity-30 group-hover/item:opacity-60 transition-opacity" />
                      <span className="relative bg-red-600 text-white text-[10px] font-black px-6 py-2.5 rounded-full uppercase tracking-widest italic shadow-xl">
                        Tập {item.id}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-slate-300 text-xs font-black uppercase tracking-widest">Hành động liên hoàn</span>
                      <span className="text-slate-600 text-[10px] font-bold uppercase tracking-[0.1em]">Continuity Segment • High Precision</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {item.tags?.map(t => (
                      <span key={t} className="text-[9px] bg-white/5 px-4 py-1.5 rounded-full text-slate-400 font-black border border-white/10 uppercase tracking-tighter">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-8 md:p-14 space-y-16">
                  {/* Vietnamese Section */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between px-2">
                      <div className="flex items-center gap-3 text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">
                        <span className="w-8 h-px bg-slate-800" />
                        <Languages size={14} className="text-blue-500" /> 
                        Nội dung kịch bản (Tiếng Việt)
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => forceSyncPrompt(idx, item.vi_prompt)}
                          className="text-[10px] font-black px-8 py-3 rounded-2xl transition-all flex items-center gap-2 border bg-blue-600/20 text-blue-400 border-blue-500/30 hover:bg-blue-600 hover:text-white hover:border-blue-500"
                        >
                           <RefreshCw size={16}/> ĐỒNG BỘ
                        </button>
                        <button 
                          onClick={() => copyToClipboard(item.vi_prompt, `${idx}_vi`)}
                          className={`text-[10px] font-black px-8 py-3 rounded-2xl transition-all flex items-center gap-2 border ${
                            copyStatus[`${idx}_vi`] 
                            ? "bg-green-600 text-white border-green-500" 
                            : "bg-black text-slate-400 border-white/10 hover:border-white/20 hover:text-white"
                          }`}
                        >
                           {copyStatus[`${idx}_vi`] ? <><Check size={16}/> ĐÃ SAO CHÉP</> : <><Copy size={16}/> COPY TIẾNG VIỆT</>}
                        </button>
                      </div>
                    </div>
                    <AutoResizeTextarea
                      value={item.vi_prompt}
                      onFocus={() => handleViTextFocus(item.vi_prompt)}
                      onChange={(e) => handleViTextChange(idx, e.target.value)}
                      onBlur={(e) => handleViTextBlur(idx, e.target.value)}
                      placeholder="..."
                      className="w-full bg-black/30 border border-white/5 rounded-[1.5rem] p-6 text-sm md:text-base text-slate-200 italic focus:border-red-600/30 focus:bg-black/50 outline-none transition-all leading-relaxed shadow-inner"
                    />
                  </div>

                  {/* English Section - PRIMARY OUTPUT */}
                  <div className="space-y-6">
                    <div className="flex justify-between items-center px-2">
                      <div className="flex items-center gap-3 text-[10px] font-black text-red-500 uppercase tracking-[0.2em]">
                        <span className="w-8 h-px bg-red-900/50" />
                        <Target size={14} /> 
                        Jimeng English AI Prompt
                      </div>
                      <button 
                        onClick={() => copyToClipboard(item.en_prompt, `${idx}_en`)}
                        className={`text-[10px] font-black px-8 py-3 rounded-2xl transition-all flex items-center gap-2 shadow-lg ${
                          copyStatus[`${idx}_en`] 
                          ? "bg-green-600 text-white border-green-500 animate-bounce" 
                          : "bg-white text-black hover:bg-slate-200"
                        }`}
                      >
                        {copyStatus[`${idx}_en`] ? <><Check size={16}/> COPIED</> : <><Copy size={16}/> COPY ENGLISH</>}
                      </button>
                    </div>
                    <div className="group/code relative">
                      <div className="absolute -inset-1 bg-gradient-to-r from-red-600/10 to-blue-600/10 rounded-[1.5rem] blur opacity-0 group-hover/code:opacity-100 transition-opacity" />
                      <div className="relative bg-black p-6 rounded-[1.5rem] border border-white/5 min-h-[140px] text-xs font-mono text-green-400/80 leading-relaxed whitespace-pre-wrap shadow-2xl">
                        <div className="absolute top-4 right-8 opacity-20 text-[9px] font-bold">RAW PAYLOAD</div>
                        {item.en_prompt}
                      </div>
                    </div>
                  </div>

                  {/* Chinese Section */}
                  <div className="space-y-6 opacity-80 hover:opacity-100 transition-opacity">
                    <div className="flex justify-between items-center px-2">
                      <div className="flex items-center gap-3 text-[10px] font-black text-blue-500 uppercase tracking-[0.2em]">
                        <span className="w-8 h-px bg-blue-900/30" />
                        <Languages size={14} /> 
                        Jimeng Chinese AI Prompt (中文)
                      </div>
                      <button 
                        onClick={() => copyToClipboard(item.cn_prompt, `${idx}_cn`)}
                        className={`text-[10px] font-black px-8 py-3 rounded-2xl transition-all flex items-center gap-2 border ${
                          copyStatus[`${idx}_cn`] 
                          ? "bg-green-600 text-white border-green-500" 
                          : "bg-black text-slate-400 border-white/10 hover:border-white/20 hover:text-white"
                        }`}
                      >
                        {copyStatus[`${idx}_cn`] ? <><Check size={16}/> 已复制</> : <><Copy size={16}/> COPY CHINESE</>}
                      </button>
                    </div>
                    <div className="bg-black/80 p-6 rounded-[1.5rem] border border-white/5 min-h-[120px] text-xs font-mono text-blue-400/70 leading-relaxed whitespace-pre-wrap shadow-inner mb-4">
                      {item.cn_prompt}
                    </div>
                  </div>

                  {/* Bottom Tech Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-12 border-t border-white/10">
                    <div className="flex flex-col gap-3 p-6 bg-white/[0.02] rounded-3xl border border-white/5 hover:bg-white/[0.05] transition-colors group/tech">
                      <Sun size={20} className="text-orange-500 group-hover/tech:rotate-45 transition-transform"/>
                      <div>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Lighting</p>
                        <p className="text-[11px] font-bold text-slate-300">Locked Global</p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-3 p-6 bg-white/[0.02] rounded-3xl border border-white/5 hover:bg-white/[0.05] transition-colors group/tech">
                      <Volume2 size={20} className="text-blue-500 group-hover/tech:scale-110 transition-transform"/>
                      <div>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">SFX Sync</p>
                        <p className="text-[11px] font-bold text-slate-300">Phase Match</p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-3 p-6 bg-white/[0.02] rounded-3xl border border-white/5 hover:bg-white/[0.05] transition-colors group/tech">
                      <Zap size={20} className="text-yellow-500 group-hover/tech:animate-pulse"/>
                      <div>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Character</p>
                        <p className="text-[11px] font-bold text-red-500">NAM Linked</p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-3 p-6 bg-white/[0.02] rounded-3xl border border-white/5 hover:bg-white/[0.05] transition-colors group/tech">
                      <Film size={20} className="text-red-500 group-hover/tech:-translate-y-1 transition-transform"/>
                      <div>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Sequence</p>
                        <p className="text-[11px] font-bold text-slate-300">Part {item.id} of {episodesCount}</p>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Continuity arrows between cards */}
                {idx < generatedPrompts.length - 1 && (
                  <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 z-20">
                    <motion.div 
                      animate={{ y: [0, 5, 0] }}
                      transition={{ duration: 2, repeat: Infinity }}
                      className="bg-red-600 p-2 rounded-full shadow-[0_0_20px_rgba(220,38,38,0.5)]"
                    >
                      <ChevronRight size={24} className="rotate-90 text-white" />
                    </motion.div>
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Floating Error Toast */}
        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: 50, x: "-50%" }}
              animate={{ opacity: 1, y: 0, x: "-50%" }}
              exit={{ opacity: 0, y: 50, x: "-50%" }}
              className="fixed bottom-10 left-1/2 bg-red-600 text-white px-8 py-5 rounded-[2rem] shadow-[0_10px_40px_rgba(220,38,38,0.5)] font-black text-sm z-[100] flex items-center gap-4 border border-white/20 backdrop-blur-xl"
            >
              <AlertCircle size={24} />
              {error}
              <button 
                onClick={() => setError(null)}
                className="bg-white/20 hover:bg-white/30 p-1.5 rounded-full transition-colors"
              >
                <Plus size={16} className="rotate-45" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Helper footer */}
        {!generatedPrompts.length && !loading && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            className="text-center pb-20"
          >
            <p className="text-[10px] font-bold text-slate-600 uppercase tracking-[0.5em] mb-4">Jimeng Continuity Protocol • v1.0.4</p>
            <div className="flex justify-center gap-10">
               <div className="flex items-center gap-2 text-[9px] uppercase font-black text-slate-700">
                  <div className="w-1.5 h-1.5 bg-slate-800 rounded-full" />
                  No Frames Cut
               </div>
               <div className="flex items-center gap-2 text-[9px] uppercase font-black text-slate-700">
                  <div className="w-1.5 h-1.5 bg-slate-800 rounded-full" />
                  Physics Validated
               </div>
               <div className="flex items-center gap-2 text-[9px] uppercase font-black text-slate-700">
                  <div className="w-1.5 h-1.5 bg-slate-800 rounded-full" />
                  {activeModule === 'action' ? 'NAM Consistency' : activeModule === 'video_clone' ? 'Video Consistency' : 'NAM & THƯ Consistency'}
               </div>
            </div>
          </motion.div>
        )}

        {/* Global Loading Overlay */}
        <AnimatePresence>
          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/80 backdrop-blur-md z-[200] flex items-center justify-center p-6"
            >
              <div className="relative">
                {/* Spinning rings */}
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                  className="w-48 h-48 rounded-full border-2 border-dashed border-red-600/30"
                />
                <motion.div
                  animate={{ rotate: -360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-4 rounded-full border-y-2 border-red-600 shadow-[0_0_30px_rgba(220,38,38,0.3)]"
                />
                
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center gap-4">
                  <motion.div
                    animate={{ scale: [1, 1.1, 1], opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  >
                    <Sparkles size={40} className="text-red-600" />
                  </motion.div>
                  <div className="space-y-1">
                    <p className="text-white font-black uppercase tracking-[0.3em] text-sm italic">AI Processing</p>
                    <p className="text-red-500/80 text-[10px] font-bold uppercase tracking-widest animate-pulse">
                      {activeModule === 'action' ? 'Tạo kịch bản...' : activeModule === 'comedy' ? 'Tạo kịch bản hài hước...' : activeModule === 'video_clone' ? 'Đang phân tích & Tạo...' : 'Tạo kịch bản Mukbang...'}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Settings Modal */}
        <AnimatePresence>
          {isSettingsOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            >
              <motion.div 
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="w-full max-w-lg bg-[#0c0c0c] border border-white/10 rounded-[2rem] p-6 md:p-8 shadow-2xl relative"
              >
                <button 
                  onClick={() => setIsSettingsOpen(false)}
                  className="absolute top-6 right-6 text-slate-500 hover:text-white transition-colors"
                >
                  <X size={20} />
                </button>
                
                <div className="flex items-center gap-3 mb-6">
                  <div className="bg-red-600/20 p-2 rounded-xl">
                     <Key size={20} className="text-red-500" />
                  </div>
                  <h2 className="text-xl font-black text-white uppercase italic tracking-tighter">Quản lý API Key</h2>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                       <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">API KEY (Gemini)</label>
                       <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors">
                          Lấy API KEY miễn phí <ExternalLink size={10} />
                       </a>
                    </div>
                    <textarea 
                      value={keysInput}
                      onChange={e => setKeysInput(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-colors font-mono text-xs placeholder:text-slate-700 resize-none"
                      placeholder="Nhập API Key... Mỗi key 1 dòng."
                      rows={6}
                    />
                  </div>
                  
                  <button 
                    onClick={saveSettings}
                    className="w-full bg-red-600 hover:bg-red-500 text-white font-black py-4 rounded-xl uppercase tracking-widest transition-colors shadow-[0_10px_20px_rgba(220,38,38,0.2)]"
                  >
                    Lưu thay đổi
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes shine {
          0% { left: -100%; }
          50% { left: 100%; }
          100% { left: 100%; }
        }
      `}} />
    </div>
  );
}

function LoginScreen({ onLogin }: { onLogin: (keys: string[]) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [keysInput, setKeysInput] = useState("");
  const [error, setError] = useState("");

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (username === "Admin" && password === "6789") {
      const keys = keysInput.split('\n').map(k => k.trim()).filter(k => k.length > 0);
      if (keys.length === 0) {
        setError("Vui lòng nhập ít nhất 1 API Key.");
        return;
      }
      onLogin(keys);
    } else {
      setError("Tên đăng nhập hoặc mật khẩu không đúng.");
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4 pb-24 selection:bg-red-600/30 font-sans">
      <div className="w-full max-w-md bg-[#0c0c0c] border border-white/10 rounded-[2.5rem] p-8 md:p-12 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-red-600/5 blur-[100px] pointer-events-none" />
        
        <div className="relative z-10">
          <div className="flex justify-center mb-8">
             <div className="bg-red-600 p-4 rounded-2xl shadow-[0_0_30px_rgba(220,38,38,0.4)]">
                <Film size={36} className="text-white" />
             </div>
          </div>
          <h2 className="text-3xl font-black text-center text-white mb-2 uppercase italic tracking-tighter">NAM PROMPT MASTER</h2>
          <p className="text-center text-slate-500 text-xs uppercase tracking-widest mb-8">Đăng nhập hệ thống</p>
          
          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Tên đăng nhập</label>
              <input 
                type="text" 
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-colors"
                placeholder="Nhập tên đăng nhập..."
              />
            </div>
            
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Mật khẩu</label>
              <input 
                type="password" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-colors"
                placeholder="Nhập mật khẩu..."
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                 <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">API KEY (Gemini)</label>
                 <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors">
                    Lấy API KEY miễn phí <ExternalLink size={10} />
                 </a>
              </div>
              <textarea 
                value={keysInput}
                onChange={e => setKeysInput(e.target.value)}
                className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-colors font-mono text-xs placeholder:text-slate-700 resize-none"
                placeholder="Nhập API Key... Mỗi key 1 dòng. Hệ thống sẽ tự động chuyển key nếu lỗi."
                rows={4}
              />
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-500 text-sm p-3 rounded-xl flex items-center gap-2">
                <AlertCircle size={16} />
                {error}
              </div>
            )}

            <button 
              type="submit"
              className="w-full bg-red-600 hover:bg-red-500 text-white font-black py-4 rounded-xl uppercase tracking-widest transition-colors shadow-[0_10px_20px_rgba(220,38,38,0.2)]"
            >
              Đăng nhập
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-white/5 text-center">
             <p className="text-slate-400 text-xs leading-relaxed">
               Liên hệ <span className="text-white font-bold">Nam Admin</span> để có thông tin tài khoản đăng nhập:<br/>
               <span className="inline-block mt-3 bg-white/5 px-4 py-1.5 rounded-full text-white font-mono border border-white/10 tracking-widest text-xs shadow-inner">Zalo: 0981028794</span>
             </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function MainApp({ apiKeys, onLogout, onUpdateApiKeys }: { apiKeys: string[], onLogout: () => void, onUpdateApiKeys: (keys: string[]) => void }) {
  const [currentModule, setCurrentModule] = useState<ModuleType>(() => {
    const saved = localStorage.getItem('nam_app_current_module');
    return (saved as ModuleType) || 'action';
  });

  const handleSwitchModule = (mod: ModuleType) => {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('nam_app_action_') || 
                    key.startsWith('nam_app_comedy_') || 
                    key.startsWith('nam_app_mukbang_') || 
                    key.startsWith('nam_app_video_'))) {
            keysToRemove.push(key);
        }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));

    setCurrentModule(mod);
    localStorage.setItem('nam_app_current_module', mod);
  };

  return (
    <>
      <MainAppInner 
        key={currentModule}
        moduleType={currentModule}
        onSwitchModule={handleSwitchModule}
        apiKeys={apiKeys}
        onLogout={onLogout}
        onUpdateApiKeys={onUpdateApiKeys}
      />
    </>
  );
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('nam_app_auth') === 'true';
  });
  const [apiKeys, setApiKeys] = useState<string[]>(() => {
    try {
      const storedKeys = localStorage.getItem('nam_app_keys');
      return storedKeys ? JSON.parse(storedKeys) : [];
    } catch (e) {
      return [];
    }
  });

  const handleLogin = (keys: string[]) => {
    setApiKeys(keys);
    setIsAuthenticated(true);
    localStorage.setItem('nam_app_auth', 'true');
    localStorage.setItem('nam_app_keys', JSON.stringify(keys));
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setApiKeys([]);
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('nam_app_')) {
            keysToRemove.push(key);
        }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
  };

  const handleUpdateApiKeys = (keys: string[]) => {
    setApiKeys(keys);
    localStorage.setItem('nam_app_keys', JSON.stringify(keys));
  };

  return (
    <>
      {!isAuthenticated ? (
         <LoginScreen onLogin={handleLogin} />
      ) : (
         <MainApp apiKeys={apiKeys} onLogout={handleLogout} onUpdateApiKeys={handleUpdateApiKeys} />
      )}

      {/* Pinned Footer */}
      <footer className="fixed bottom-0 left-0 right-0 z-[100] bg-black/80 backdrop-blur-md border-t border-white/5 py-3 md:py-4 px-6 shadow-[0_-10px_30px_rgba(0,0,0,0.5)]">
        <div className="max-w-5xl mx-auto flex items-center justify-center gap-2 md:gap-4">
           <div className="flex items-center gap-2 px-4 py-1.5 bg-red-600/10 border border-red-500/20 rounded-full">
             <MessageCircle size={14} className="text-red-500" />
             <span className="text-[10px] md:text-xs font-black text-slate-300 uppercase tracking-widest whitespace-nowrap">
               Liên hệ hỗ trợ: <span className="text-white">Nam 0981028794</span>
             </span>
           </div>
        </div>
      </footer>
    </>
  );
}

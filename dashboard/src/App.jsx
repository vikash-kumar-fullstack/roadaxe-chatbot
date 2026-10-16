import React, { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  LayoutDashboard,
  Users,
  Settings,
  Activity,
  Search,
  Filter,
  Pause,
  Play,
  CheckCircle,
  AlertCircle,
  Clock,
  ArrowUpRight,
  FileText,
  CloudUpload,
  User,
  MessageSquare,
  Bot,
  Terminal,
  Shield,
  Download,
  Package
} from "lucide-react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from "chart.js";
import { Line, Bar } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// Admin Authorization Header (Using Basic Auth from .env config defaults)
const authHeaders = {
  Authorization: "Basic " + btoa("admin:admin12345!")
};

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);
  const queryClient = useQueryClient();

  const [isConnectionLost, setIsConnectionLost] = useState(false);
  const [timelinePage, setTimelinePage] = useState(1);
  const [timelineMessages, setTimelineMessages] = useState([]);
  const [hasMoreTimeline, setHasMoreTimeline] = useState(true);

  // Axios response interceptor for monitoring connection loss
  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => {
        setIsConnectionLost(false);
        return response;
      },
      (error) => {
        if (!error.response) {
          setIsConnectionLost(true);
        } else {
          setIsConnectionLost(false);
        }
        return Promise.reject(error);
      }
    );
    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, []);

  // --- V2 STATES AND FETCHES ---
  const [templates, setTemplates] = useState([]);
  const [isTemplateFormOpen, setIsTemplateFormOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);

  const [prompts, setPrompts] = useState([]);
  const [isPromptFormOpen, setIsPromptFormOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState(null);

  const [executives, setExecutives] = useState([]);
  const [isExecFormOpen, setIsExecFormOpen] = useState(false);
  const [editingExec, setEditingExec] = useState(null);

  const [flags, setFlags] = useState([]);
  const [isFlagFormOpen, setIsFlagFormOpen] = useState(false);
  const [editingFlag, setEditingFlag] = useState(null);

  const [failedJobs, setFailedJobs] = useState([]);

  const fetchTemplates = async () => {
    try {
      const res = await axios.get("/admin/templates", { headers: authHeaders });
      setTemplates(res.data);
    } catch (e) { console.error(e); }
  };
  const fetchPrompts = async () => {
    try {
      const res = await axios.get("/admin/prompts", { headers: authHeaders });
      setPrompts(res.data);
    } catch (e) { console.error(e); }
  };
  const fetchExecutives = async () => {
    try {
      const res = await axios.get("/admin/executives", { headers: authHeaders });
      setExecutives(res.data);
    } catch (e) { console.error(e); }
  };
  const fetchFlags = async () => {
    try {
      const res = await axios.get("/admin/flags", { headers: authHeaders });
      setFlags(res.data);
    } catch (e) { console.error(e); }
  };
  const fetchFailedJobs = async () => {
    try {
      const res = await axios.get("/admin/failed-jobs", { headers: authHeaders });
      setFailedJobs(res.data);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    if (activeTab === "templates") fetchTemplates();
    if (activeTab === "prompts") fetchPrompts();
    if (activeTab === "executives") fetchExecutives();
    if (activeTab === "flags") fetchFlags();
    if (activeTab === "failed-jobs") fetchFailedJobs();
  }, [activeTab]);

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    const f = e.target;
    const payload = {
      source: f.tplSource.value,
      campaign: f.tplCampaign.value,
      stage: f.tplStage.value,
      whatsappTemplate: f.tplTemplate.value,
      language: f.tplLanguage.value,
      variables: f.tplVariables.value ? f.tplVariables.value.split(",").map(v => v.trim()) : [],
      active: f.tplActive.checked
    };
    try {
      if (editingTemplate) {
        await axios.patch(`/admin/templates/${editingTemplate._id}`, payload, { headers: authHeaders });
      } else {
        await axios.post("/admin/templates", payload, { headers: authHeaders });
      }
      setIsTemplateFormOpen(false);
      setEditingTemplate(null);
      fetchTemplates();
    } catch (err) { alert(err.message); }
  };

  const handleSavePrompt = async (e) => {
    e.preventDefault();
    const f = e.target;
    const payload = {
      source: f.pmpSource.value,
      campaign: f.pmpCampaign.value,
      model: f.pmpModel.value,
      temperature: parseFloat(f.pmpTemp.value),
      maxTokens: parseInt(f.pmpMaxTokens.value),
      systemInstruction: f.pmpInstruction.value,
      active: f.pmpActive.checked
    };
    try {
      if (editingPrompt) {
        await axios.patch(`/admin/prompts/${editingPrompt._id}`, payload, { headers: authHeaders });
      } else {
        await axios.post("/admin/prompts", payload, { headers: authHeaders });
      }
      setIsPromptFormOpen(false);
      setEditingPrompt(null);
      fetchPrompts();
    } catch (err) { alert(err.message); }
  };

  const handleSaveExecutive = async (e) => {
    e.preventDefault();
    const f = e.target;
    const payload = {
      name: f.excName.value,
      phone: f.excPhone.value,
      city: f.excCity.value || "",
      specialization: f.excSpecialization.value ? f.excSpecialization.value.split(",").map(v => v.trim()) : [],
      active: f.excActive.checked
    };
    try {
      if (editingExec) {
        await axios.patch(`/admin/executives/${editingExec._id}`, payload, { headers: authHeaders });
      } else {
        await axios.post("/admin/executives", payload, { headers: authHeaders });
      }
      setIsExecFormOpen(false);
      setEditingExec(null);
      fetchExecutives();
    } catch (err) { alert(err.message); }
  };

  const handleSaveFlag = async (e) => {
    e.preventDefault();
    const f = e.target;
    const payload = {
      key: f.flgKey.value,
      value: f.flgValue.value === "true",
      description: f.flgDesc.value || ""
    };
    try {
      if (editingFlag) {
        await axios.patch(`/admin/flags/${editingFlag._id}`, payload, { headers: authHeaders });
      } else {
        await axios.post("/admin/flags", payload, { headers: authHeaders });
      }
      setIsFlagFormOpen(false);
      setEditingFlag(null);
      fetchFlags();
    } catch (err) { alert(err.message); }
  };

  // Queries
  const { data: dashboard, isLoading: isDashLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const res = await axios.get("/admin/dashboard", { headers: authHeaders });
      return res.data;
    },
    refetchInterval: 10000 // Poll every 10s
  });

  const { data: settings, isLoading: isSettingsLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await axios.get("/admin/settings", { headers: authHeaders });
      return res.data;
    }
  });

  // Leads Pagination & Filtering states
  const [leadsPage, setLeadsPage] = useState(1);
  const [leadsSearch, setLeadsSearch] = useState("");
  const [leadsStatus, setLeadsStatus] = useState("");
  const [leadsPaused, setLeadsPaused] = useState("");

  const { data: leadsData, isLoading: isLeadsLoading } = useQuery({
    queryKey: ["leads", leadsPage, leadsSearch, leadsStatus, leadsPaused],
    queryFn: async () => {
      const res = await axios.get("/admin/leads", {
        headers: authHeaders,
        params: {
          page: leadsPage,
          limit: 8,
          search: leadsSearch,
          status: leadsStatus,
          isPaused: leadsPaused
        }
      });
      return res.data;
    }
  });

  // Timeline History Query (page 1)
  const { data: latestTimelinePage, isLoading: isTimelineLoading } = useQuery({
    queryKey: ["timeline", selectedLeadId],
    queryFn: async () => {
      if (!selectedLeadId) return [];
      const res = await axios.get(`/admin/leads/${selectedLeadId}/history`, {
        params: { page: 1, limit: 50 },
        headers: authHeaders
      });
      return res.data;
    },
    enabled: !!selectedLeadId
  });

  // Reset page and timeline list when selectedLeadId changes
  useEffect(() => {
    setTimelinePage(1);
    setHasMoreTimeline(true);
    setTimelineMessages([]);
  }, [selectedLeadId]);

  // Merge page 1 when it updates
  useEffect(() => {
    if (latestTimelinePage) {
      if (timelinePage === 1) {
        setTimelineMessages(latestTimelinePage);
        setHasMoreTimeline(latestTimelinePage.length === 50);
      } else {
        setTimelineMessages((prev) => {
          const latestIds = new Set(latestTimelinePage.map((m) => m._id));
          const filteredPrev = prev.filter((m) => !latestIds.has(m._id));
          return [...filteredPrev, ...latestTimelinePage];
        });
      }
    }
  }, [latestTimelinePage]);

  // Load older messages (pages > 1)
  const [isTimelineLoadingMore, setIsTimelineLoadingMore] = useState(false);
  const loadMoreTimeline = async () => {
    if (!selectedLeadId || isTimelineLoadingMore || !hasMoreTimeline) return;
    setIsTimelineLoadingMore(true);
    const nextPage = timelinePage + 1;
    try {
      const res = await axios.get(`/admin/leads/${selectedLeadId}/history`, {
        params: { page: nextPage, limit: 50 },
        headers: authHeaders
      });
      if (res.data.length < 50) {
        setHasMoreTimeline(false);
      }
      setTimelineMessages((prev) => {
        const prevIds = new Set(prev.map((m) => m._id));
        const filteredNew = res.data.filter((m) => !prevIds.has(m._id));
        return [...filteredNew, ...prev];
      });
      setTimelinePage(nextPage);
    } catch (err) {
      console.error("Failed to load more messages", err);
    } finally {
      setIsTimelineLoadingMore(false);
    }
  };

  // Mutations
  const updateSettingsMutation = useMutation({
    mutationFn: async (updatedBody) => {
      const res = await axios.patch("/admin/settings", updatedBody, { headers: authHeaders });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["settings"]);
      alert("✅ Settings updated successfully!");
    },
    onError: (err) => {
      alert(`❌ Update failed: ${err.response?.data?.error || err.message}`);
    }
  });

  const patchLeadMutation = useMutation({
    mutationFn: async ({ id, payload }) => {
      const res = await axios.patch(`/admin/leads/${id}`, payload, { headers: authHeaders });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["leads"]);
      queryClient.invalidateQueries(["dashboard"]);
      if (selectedLeadId) {
        queryClient.invalidateQueries(["timeline", selectedLeadId]);
      }
    }
  });

  const uploadCatalogMutation = useMutation({
    mutationFn: async (formData) => {
      const res = await axios.post("/admin/catalog", formData, {
        headers: {
          ...authHeaders,
          "Content-Type": "multipart/form-data"
        }
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["settings"]);
      alert("✅ Catalog uploaded and updated successfully!");
    },
    onError: (err) => {
      alert(`❌ Catalog upload failed: ${err.response?.data?.error || err.message}`);
    }
  });

  const [manualMsgText, setManualMsgText] = useState("");
  const [manualMsgTarget, setManualMsgTarget] = useState("");
  const sendManualMessageMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await axios.post("/admin/message", payload, { headers: authHeaders });
      return res.data;
    },
    onSuccess: () => {
      setManualMsgText("");
      queryClient.invalidateQueries(["leads"]);
      if (selectedLeadId) {
        queryClient.invalidateQueries(["timeline", selectedLeadId]);
      }
      alert("📨 Manual message sent successfully and automation paused!");
    },
    onError: (err) => {
      alert(`❌ Failed to send: ${err.response?.data?.error || err.message}`);
    }
  });

  const rollbackCatalogMutation = useMutation({
    mutationFn: async (version) => {
      const res = await axios.post(
        "/admin/catalog/rollback",
        { version: Number(version) },
        { headers: authHeaders }
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["settings"]);
      alert("✅ Catalog rolled back successfully!");
    },
    onError: (err) => {
      alert(`❌ Catalog rollback failed: ${err.response?.data?.error || err.message}`);
    }
  });

  // Product CMS state & query
  const [editingProduct, setEditingProduct] = useState(null);
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);

  const { data: products, isLoading: isProductsLoading } = useQuery({
    queryKey: ["products"],
    queryFn: async () => {
      const res = await axios.get("/admin/products", { headers: authHeaders });
      return res.data;
    }
  });

  const createProductMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await axios.post("/admin/products", payload, { headers: authHeaders });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["products"]);
      alert("✅ Product created successfully!");
    },
    onError: (err) => {
      alert(`❌ Failed to create product: ${err.response?.data?.error || err.message}`);
    }
  });

  const updateProductMutation = useMutation({
    mutationFn: async ({ id, payload }) => {
      const res = await axios.patch(`/admin/products/${id}`, payload, { headers: authHeaders });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["products"]);
      alert("✅ Product updated successfully!");
    },
    onError: (err) => {
      alert(`❌ Failed to update product: ${err.response?.data?.error || err.message}`);
    }
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (id) => {
      const res = await axios.delete(`/admin/products/${id}`, { headers: authHeaders });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["products"]);
      alert("🗑️ Product deleted successfully!");
    },
    onError: (err) => {
      alert(`❌ Failed to delete product: ${err.response?.data?.error || err.message}`);
    }
  });

  // Handle Export CSV
  const handleExportCSV = () => {
    if (!leadsData?.leads) return;
    const headers = "Name,Phone,Source,Status,isPaused,LastMessageAt\n";
    const rows = leadsData.leads
      .map(
        (l) =>
          `"${l.name}","${l.phone}","${l.source}","${l.status}",${l.isPaused},"${l.lastMessageAt}"`
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", `roadxbot_leads_${Date.now()}.csv`);
    a.click();
  };

  return (
    <div className="flex h-screen bg-[#0f172a] text-slate-100 font-sans overflow-hidden">
      {isConnectionLost && (
        <div className="bg-amber-600 text-slate-900 font-bold px-4 py-2 text-center text-sm flex items-center justify-center gap-2 z-50 fixed top-0 left-0 w-full shadow-lg">
          <AlertCircle className="w-4 h-4 animate-bounce" />
          <span>⚠️ Connection lost. Reconnecting to RoadxBot server...</span>
        </div>
      )}
      {/* SIDEBAR */}
      <aside className="w-64 bg-[#1e293b] border-r border-[#334155] flex flex-col justify-between">
        <div>
          <div className="p-6 border-b border-[#334155] flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg text-white">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-tight">RoadxBot Admin</h1>
              <span className="text-xs text-blue-400 font-medium">Indoor Axe Metal</span>
            </div>
          </div>
          <nav className="p-4 space-y-1">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${
                activeTab === "dashboard"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-900/30"
                  : "text-slate-400 hover:bg-[#334155] hover:text-slate-100"
              }`}
            >
              <LayoutDashboard className="w-5 h-5" />
              Dashboard
            </button>
            <button
              onClick={() => setActiveTab("leads")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${
                activeTab === "leads"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-900/30"
                  : "text-slate-400 hover:bg-[#334155] hover:text-slate-100"
              }`}
            >
              <Users className="w-5 h-5" />
              Leads Management
            </button>
            <button
              onClick={() => setActiveTab("settings")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${
                activeTab === "settings"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-900/30"
                  : "text-slate-400 hover:bg-[#334155] hover:text-slate-100"
              }`}
            >
              <Settings className="w-5 h-5" />
              Company Settings
            </button>
            <button
              onClick={() => setActiveTab("products")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${
                activeTab === "products"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-900/30"
                  : "text-slate-400 hover:bg-[#334155] hover:text-slate-100"
              }`}
            >
              <Package className="w-5 h-5" />
              Product CMS
            </button>
            <button
              onClick={() => setActiveTab("templates")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${
                activeTab === "templates"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-900/30"
                  : "text-slate-400 hover:bg-[#334155] hover:text-slate-100"
              }`}
            >
              <FileText className="w-5 h-5" />
              WhatsApp Templates
            </button>
            <button
              onClick={() => setActiveTab("prompts")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${
                activeTab === "prompts"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-900/30"
                  : "text-slate-400 hover:bg-[#334155] hover:text-slate-100"
              }`}
            >
              <Bot className="w-5 h-5" />
              AI Prompt Engine
            </button>
            <button
              onClick={() => setActiveTab("executives")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${
                activeTab === "executives"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-900/30"
                  : "text-slate-400 hover:bg-[#334155] hover:text-slate-100"
              }`}
            >
              <Users className="w-5 h-5" />
              Executive CMS
            </button>
            <button
              onClick={() => setActiveTab("flags")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${
                activeTab === "flags"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-900/30"
                  : "text-slate-400 hover:bg-[#334155] hover:text-slate-100"
              }`}
            >
              <Activity className="w-5 h-5" />
              Feature Flags
            </button>
            <button
              onClick={() => setActiveTab("failed-jobs")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${
                activeTab === "failed-jobs"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-900/30"
                  : "text-slate-400 hover:bg-[#334155] hover:text-slate-100"
              }`}
            >
              <AlertCircle className="w-5 h-5" />
              DLQ Failed Syncs
            </button>
          </nav>
        </div>
        <div className="p-4 border-t border-[#334155] flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center font-bold text-blue-400">
            A
          </div>
          <div>
            <div className="font-semibold text-sm">System Admin</div>
            <div className="text-xs text-slate-500">Connected</div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTAINER */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <header className="h-16 border-b border-[#334155] bg-[#1e293b]/50 backdrop-blur flex items-center justify-between px-8 z-10">
          <h2 className="font-bold text-xl tracking-tight capitalize">{activeTab} Panel</h2>
          <div className="flex items-center gap-4">
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">System Healthy</span>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8 bg-[#0f172a]">
          {/* TAB 1: DASHBOARD */}
          {activeTab === "dashboard" && (
            <div className="space-y-8">
              {isDashLoading ? (
                <div className="flex items-center justify-center h-64">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                </div>
              ) : (
                <>
                  {/* METRIC CARDS GRID */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="bg-[#1e293b] p-6 rounded-xl border border-[#334155] shadow-lg hover:border-blue-500/50 transition">
                      <div className="flex justify-between items-start text-slate-400 text-sm font-semibold uppercase">
                        Total Leads
                        <Users className="w-5 h-5 text-blue-500" />
                      </div>
                      <div className="text-3xl font-extrabold mt-2 text-white">{dashboard?.totalLeads}</div>
                      <div className="text-xs text-slate-500 mt-1">Overall database count</div>
                    </div>
                    <div className="bg-[#1e293b] p-6 rounded-xl border border-[#334155] shadow-lg hover:border-emerald-500/50 transition">
                      <div className="flex justify-between items-start text-slate-400 text-sm font-semibold uppercase">
                        Interested Leads
                        <CheckCircle className="w-5 h-5 text-emerald-500" />
                      </div>
                      <div className="text-3xl font-extrabold mt-2 text-white">{dashboard?.interested}</div>
                      <div className="text-xs text-slate-500 mt-1">Funnel conversion endpoint</div>
                    </div>
                    <div className="bg-[#1e293b] p-6 rounded-xl border border-[#334155] shadow-lg hover:border-amber-500/50 transition">
                      <div className="flex justify-between items-start text-slate-400 text-sm font-semibold uppercase">
                        Human Takeovers
                        <Pause className="w-5 h-5 text-amber-500" />
                      </div>
                      <div className="text-3xl font-extrabold mt-2 text-white">{dashboard?.humanActive}</div>
                      <div className="text-xs text-slate-500 mt-1">Bot paused / manual active</div>
                    </div>
                    <div className="bg-[#1e293b] p-6 rounded-xl border border-[#334155] shadow-lg hover:border-pink-500/50 transition">
                      <div className="flex justify-between items-start text-slate-400 text-sm font-semibold uppercase">
                        Today's Chats
                        <Activity className="w-5 h-5 text-pink-500" />
                      </div>
                      <div className="text-3xl font-extrabold mt-2 text-white">{dashboard?.todayConversations}</div>
                      <div className="text-xs text-slate-500 mt-1">Active in last 24 hours</div>
                    </div>
                  </div>

                  {/* RATES */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-[#1e293b] p-6 rounded-xl border border-[#334155] flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-slate-400 uppercase">Conversion Rate</div>
                        <div className="text-4xl font-extrabold text-white mt-1">{dashboard?.conversionPercent}%</div>
                        <div className="text-xs text-slate-500 mt-1">Interested / Total Leads</div>
                      </div>
                      <div className="bg-emerald-950/50 p-4 rounded-full border border-emerald-500/30 text-emerald-400 font-bold text-xl">
                        📈
                      </div>
                    </div>
                    <div className="bg-[#1e293b] p-6 rounded-xl border border-[#334155] flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-slate-400 uppercase">Message Delivery Success</div>
                        <div className="text-4xl font-extrabold text-white mt-1">{dashboard?.deliveryPercent}%</div>
                        <div className="text-xs text-slate-500 mt-1">Delivered outbound messages</div>
                      </div>
                      <div className="bg-blue-950/50 p-4 rounded-full border border-blue-500/30 text-blue-400 font-bold text-xl">
                        🚀
                      </div>
                    </div>
                  </div>

                  {/* CHARTS CONTAINER */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <div className="bg-[#1e293b] p-6 rounded-xl border border-[#334155]">
                      <h3 className="font-semibold text-sm uppercase text-slate-400 mb-4">Lead Ingestion Trend (7d)</h3>
                      <div className="h-72">
                        <Line
                          data={{
                            labels: dashboard?.leadTrend7d.map((t) => t.date),
                            datasets: [
                              {
                                label: "New Leads",
                                data: dashboard?.leadTrend7d.map((t) => t.count),
                                borderColor: "#3b82f6",
                                backgroundColor: "rgba(59, 130, 246, 0.1)",
                                fill: true,
                                tension: 0.3
                              }
                            ]
                          }}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            scales: {
                              y: { beginAtZero: true, grid: { color: "#334155" } },
                              x: { grid: { color: "#334155" } }
                            }
                          }}
                        />
                      </div>
                    </div>

                    <div className="bg-[#1e293b] p-6 rounded-xl border border-[#334155]">
                      <h3 className="font-semibold text-sm uppercase text-slate-400 mb-4">Daily Volume sent (7d)</h3>
                      <div className="h-72">
                        <Bar
                          data={{
                            labels: dashboard?.messagesSent7d.map((t) => t.date),
                            datasets: [
                              {
                                label: "Total Outbound",
                                data: dashboard?.messagesSent7d.map((t) => t.count),
                                backgroundColor: "#8b5cf6"
                              },
                              {
                                label: "Followups",
                                data: dashboard?.followups7d.map((t) => t.count),
                                backgroundColor: "#ec4899"
                              }
                            ]
                          }}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            scales: {
                              y: { beginAtZero: true, grid: { color: "#334155" } },
                              x: { grid: { color: "#334155" } }
                            }
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 2: LEADS */}
          {activeTab === "leads" && (
            <div className="space-y-6">
              {/* FILTERS TOOLBAR */}
              <div className="bg-[#1e293b] p-4 rounded-xl border border-[#334155] flex flex-wrap gap-4 items-center justify-between">
                <div className="flex gap-4 flex-wrap items-center">
                  <div className="relative">
                    <Search className="w-5 h-5 absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Search name or phone..."
                      value={leadsSearch}
                      onChange={(e) => {
                        setLeadsSearch(e.target.value);
                        setLeadsPage(1);
                      }}
                      className="pl-10 pr-4 py-2 bg-[#0f172a] rounded-lg border border-[#334155] text-sm focus:outline-none focus:border-blue-500 w-64 text-white"
                    />
                  </div>

                  <select
                    value={leadsStatus}
                    onChange={(e) => {
                      setLeadsStatus(e.target.value);
                      setLeadsPage(1);
                    }}
                    className="px-3 py-2 bg-[#0f172a] rounded-lg border border-[#334155] text-sm focus:outline-none focus:border-blue-500 text-white"
                  >
                    <option value="">All Statuses</option>
                    <option value="NEW">New</option>
                    <option value="RESPONDED">Responded</option>
                    <option value="INTERESTED">Interested</option>
                    <option value="OPTED_OUT">Opted Out</option>
                  </select>

                  <select
                    value={leadsPaused}
                    onChange={(e) => {
                      setLeadsPaused(e.target.value);
                      setLeadsPage(1);
                    }}
                    className="px-3 py-2 bg-[#0f172a] rounded-lg border border-[#334155] text-sm focus:outline-none focus:border-blue-500 text-white"
                  >
                    <option value="">All Types</option>
                    <option value="false">Bot Active</option>
                    <option value="true">Human Active (Paused)</option>
                  </select>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={handleExportCSV}
                    className="flex items-center gap-2 bg-[#334155] hover:bg-slate-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition"
                  >
                    <Download className="w-4 h-4" />
                    Export CSV
                  </button>
                </div>
              </div>

              {/* LEADS DATATABLE */}
              <div className="bg-[#1e293b] rounded-xl border border-[#334155] overflow-hidden shadow-lg">
                {isLeadsLoading ? (
                  <div className="flex items-center justify-center h-64">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                  </div>
                ) : (
                  <>
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#0f172a]/50 text-slate-400 font-semibold uppercase text-xs border-b border-[#334155]">
                          <th className="px-6 py-4">Name</th>
                          <th className="px-6 py-4">Phone</th>
                          <th className="px-6 py-4">Source</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4">Automation</th>
                          <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#334155] text-sm">
                        {leadsData?.leads?.length === 0 ? (
                          <tr>
                            <td colSpan="6" className="text-center py-8 text-slate-500">
                              No leads found matching criteria.
                            </td>
                          </tr>
                        ) : (
                          leadsData?.leads?.map((lead) => (
                            <tr key={lead._id} className="hover:bg-slate-800/30 transition">
                              <td className="px-6 py-4 font-medium text-white">{lead.name}</td>
                              <td className="px-6 py-4 text-slate-300">{lead.phone}</td>
                              <td className="px-6 py-4">
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-900 border border-slate-700 text-slate-400">
                                  {lead.source}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold border uppercase ${
                                    lead.status === "NEW"
                                      ? "bg-blue-950/50 border-blue-500/30 text-blue-400"
                                      : lead.status === "RESPONDED"
                                      ? "bg-indigo-950/50 border-indigo-500/30 text-indigo-400"
                                      : lead.status === "INTERESTED"
                                      ? "bg-emerald-950/50 border-emerald-500/30 text-emerald-400"
                                      : "bg-red-950/50 border-red-500/30 text-red-400"
                                  }`}
                                >
                                  {lead.status}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <span
                                  className={`px-2 py-0.5 rounded text-xs font-semibold ${
                                    lead.isPaused
                                      ? "bg-amber-950/50 border border-amber-500/30 text-amber-400"
                                      : "bg-emerald-950/50 border border-emerald-500/30 text-emerald-400"
                                  }`}
                                >
                                  {lead.isPaused ? "Paused (Human)" : "Active (Bot)"}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-right space-x-2">
                                <button
                                  onClick={() => {
                                    setSelectedLeadId(lead._id);
                                    setIsTimelineOpen(true);
                                  }}
                                  className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold px-3 py-1.5 rounded transition"
                                >
                                  View Chat
                                </button>
                                <button
                                  onClick={() =>
                                    patchLeadMutation.mutate({
                                      id: lead._id,
                                      payload: { isPaused: !lead.isPaused }
                                    })
                                  }
                                  className={`text-xs font-semibold px-3 py-1.5 rounded transition ${
                                    lead.isPaused
                                      ? "bg-emerald-950 text-emerald-400 hover:bg-emerald-900"
                                      : "bg-amber-950 text-amber-400 hover:bg-amber-900"
                                  }`}
                                >
                                  {lead.isPaused ? "Resume Bot" : "Pause Bot"}
                                </button>
                                {lead.status !== "INTERESTED" && (
                                  <button
                                    onClick={() =>
                                      patchLeadMutation.mutate({
                                        id: lead._id,
                                        payload: { status: "INTERESTED" }
                                      })
                                    }
                                    className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-3 py-1.5 rounded transition"
                                  >
                                    Interested
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>

                    {/* PAGINATION PANEL */}
                    <div className="bg-[#0f172a]/50 p-4 border-t border-[#334155] flex items-center justify-between text-xs">
                      <div className="text-slate-400">
                        Page <span className="font-semibold text-white">{leadsData?.currentPage}</span> of{" "}
                        <span className="font-semibold text-white">{leadsData?.totalPages || 1}</span> (Total Leads:{" "}
                        <span className="font-semibold text-white">{leadsData?.totalLeads}</span>)
                      </div>
                      <div className="flex gap-2">
                        <button
                          disabled={leadsPage === 1}
                          onClick={() => setLeadsPage((p) => Math.max(p - 1, 1))}
                          className="px-3 py-1.5 bg-[#334155] text-white hover:bg-slate-700 disabled:opacity-50 disabled:hover:bg-[#334155] font-semibold rounded transition"
                        >
                          Prev
                        </button>
                        <button
                          disabled={leadsPage >= (leadsData?.totalPages || 1)}
                          onClick={() => setLeadsPage((p) => p + 1)}
                          className="px-3 py-1.5 bg-[#334155] text-white hover:bg-slate-700 disabled:opacity-50 disabled:hover:bg-[#334155] font-semibold rounded transition"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: SETTINGS */}
          {activeTab === "settings" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {isSettingsLoading ? (
                <div className="flex items-center justify-center h-64 col-span-3">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                </div>
              ) : (
                <>
                  {/* EDITABLE SETTINGS FORM */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = e.target;
                      const payload = {
                        pricingText: form.pricingText.value,
                        workingHours: form.workingHours.value,
                        location: form.location.value,
                        followUpTimings: {
                          first: Number(form.firstFollow.value),
                          second: Number(form.secondFollow.value),
                          third: Number(form.thirdFollow.value)
                        },
                        featureFlags: {
                          botEnabled: form.botEnabled.checked,
                          aiEnabled: form.aiEnabled.checked,
                          followupsEnabled: form.followupsEnabled.checked,
                          maintenanceMode: form.maintenanceMode.checked
                        }
                      };
                      updateSettingsMutation.mutate(payload);
                    }}
                    className="lg:col-span-2 space-y-6 bg-[#1e293b] p-8 rounded-xl border border-[#334155] shadow-lg"
                  >
                    <h3 className="font-bold text-lg text-white border-b border-[#334155] pb-3 mb-6">Settings Setup</h3>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                          1st Follow-up (Hrs)
                        </label>
                        <input
                          type="number"
                          name="firstFollow"
                          defaultValue={settings?.followUpTimings?.first}
                          className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                          2nd Follow-up (Hrs)
                        </label>
                        <input
                          type="number"
                          name="secondFollow"
                          defaultValue={settings?.followUpTimings?.second}
                          className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                          3rd Follow-up (Hrs)
                        </label>
                        <input
                          type="number"
                          name="thirdFollow"
                          defaultValue={settings?.followUpTimings?.third}
                          className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Working Hours</label>
                      <input
                        type="text"
                        name="workingHours"
                        defaultValue={settings?.workingHours}
                        className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Location</label>
                      <input
                        type="text"
                        name="location"
                        defaultValue={settings?.location}
                        className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Pricing text</label>
                      <textarea
                        name="pricingText"
                        rows="3"
                        defaultValue={settings?.pricingText}
                        className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
                      />
                    </div>

                    {/* FEATURE FLAGS */}
                    <div className="space-y-3 bg-[#0f172a]/50 p-4 rounded-lg border border-[#334155]">
                      <h4 className="font-semibold text-xs uppercase tracking-wider text-blue-400">Emergency & Feature Control</h4>
                      <div className="grid grid-cols-2 gap-4">
                        <label className="flex items-center gap-3 text-sm cursor-pointer select-none text-slate-300">
                          <input
                            type="checkbox"
                            name="botEnabled"
                            defaultChecked={settings?.featureFlags?.botEnabled}
                            className="w-4 h-4 text-blue-600 bg-slate-900 border-slate-700 rounded focus:ring-blue-500"
                          />
                          Enable Bot replies
                        </label>
                        <label className="flex items-center gap-3 text-sm cursor-pointer select-none text-slate-300">
                          <input
                            type="checkbox"
                            name="aiEnabled"
                            defaultChecked={settings?.featureFlags?.aiEnabled}
                            className="w-4 h-4 text-blue-600 bg-slate-900 border-slate-700 rounded focus:ring-blue-500"
                          />
                          Enable Gemini AI
                        </label>
                        <label className="flex items-center gap-3 text-sm cursor-pointer select-none text-slate-300">
                          <input
                            type="checkbox"
                            name="followupsEnabled"
                            defaultChecked={settings?.featureFlags?.followupsEnabled}
                            className="w-4 h-4 text-blue-600 bg-slate-900 border-slate-700 rounded focus:ring-blue-500"
                          />
                          Enable Followups
                        </label>
                        <label className="flex items-center gap-3 text-sm cursor-pointer select-none text-slate-300">
                          <input
                            type="checkbox"
                            name="maintenanceMode"
                            defaultChecked={settings?.featureFlags?.maintenanceMode}
                            className="w-4 h-4 text-blue-600 bg-slate-900 border-slate-700 rounded focus:ring-blue-500"
                          />
                          Maintenance Mode
                        </label>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={updateSettingsMutation.isPending}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-lg shadow transition disabled:opacity-50 text-sm"
                    >
                      Save Configuration Settings
                    </button>
                  </form>

                  {/* CATALOG MANAGEMENT PANEL */}
                  <div className="space-y-6 bg-[#1e293b] p-8 rounded-xl border border-[#334155] shadow-lg h-fit">
                    <h3 className="font-bold text-lg text-white border-b border-[#334155] pb-3 mb-6">Catalog upload</h3>

                    <div className="space-y-4">
                      <div>
                        <span className="text-xs uppercase text-slate-400 font-semibold block mb-1">Active Version</span>
                        <div className="text-2xl font-extrabold text-blue-400">
                          v{settings?.catalog?.version || 1}
                        </div>
                      </div>

                      <div>
                        <span className="text-xs uppercase text-slate-400 font-semibold block mb-1">WhatsApp Media ID</span>
                        <div className="text-xs font-mono text-slate-300 truncate bg-[#0f172a] p-2 rounded border border-[#334155]">
                          {settings?.catalog?.mediaId || "Fallback default ID active"}
                        </div>
                      </div>

                      <div>
                        <span className="text-xs uppercase text-slate-400 font-semibold block mb-1">Deployment Status</span>
                        <span
                          className={`px-2.5 py-0.5 rounded text-xs font-semibold uppercase ${
                            settings?.catalog?.status === "ACTIVE"
                              ? "bg-emerald-950 border border-emerald-500/30 text-emerald-400"
                              : settings?.catalog?.status === "PENDING"
                              ? "bg-amber-950 border border-amber-500/30 text-amber-400 animate-pulse"
                              : "bg-red-950 border border-red-500/30 text-red-400"
                          }`}
                        >
                          {settings?.catalog?.status || "ACTIVE"}
                        </span>
                      </div>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const file = e.target.file.files[0];
                        if (!file) return alert("Please select a PDF file first");
                        const formData = new FormData();
                        formData.append("catalog", file);
                        uploadCatalogMutation.mutate(formData);
                      }}
                      className="mt-6 border-t border-[#334155] pt-6 space-y-4"
                    >
                      <label className="block text-xs uppercase text-slate-400 font-semibold mb-1">Upload New PDF</label>
                      <input
                        type="file"
                        name="file"
                        accept="application/pdf"
                        className="w-full text-sm text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 file:cursor-pointer"
                      />
                      <button
                        type="submit"
                        disabled={uploadCatalogMutation.isPending}
                        className="w-full flex items-center justify-center gap-2 bg-[#334155] hover:bg-slate-700 text-white font-semibold py-2 rounded-lg text-sm transition disabled:opacity-50"
                      >
                        <CloudUpload className="w-5 h-5" />
                        Upload & Sync to WhatsApp
                      </button>
                    </form>

                    {/* Catalog Rollback Selector Form */}
                    {settings?.catalogs && settings.catalogs.length > 0 && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const version = e.target.rollbackVersion.value;
                          if (!version) return alert("Please select a version to rollback");
                          rollbackCatalogMutation.mutate(version);
                        }}
                        className="mt-6 border-t border-[#334155] pt-6 space-y-4"
                      >
                        <label className="block text-xs uppercase text-slate-400 font-semibold mb-1">Rollback Catalog Version</label>
                        <div className="flex gap-2">
                          <select
                            name="rollbackVersion"
                            className="flex-1 px-3 py-2 bg-[#0f172a] rounded-lg border border-[#334155] text-sm focus:outline-none focus:border-blue-500 text-white"
                          >
                            <option value="">Select version...</option>
                            {settings.catalogs
                              .filter((c) => c.status === "ACTIVE" || c.status === "ARCHIVED")
                              .map((c) => (
                                <option key={c.version} value={c.version}>
                                  v{c.version} - {c.mediaId ? `ID: ${c.mediaId.substring(0, 8)}...` : "No ID"} ({c.status})
                                </option>
                              ))
                            }
                          </select>
                          <button
                            type="submit"
                            disabled={rollbackCatalogMutation.isPending}
                            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition disabled:opacity-50"
                          >
                            Rollback
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 4: PRODUCTS */}
          {activeTab === "products" && (
            <div className="space-y-6">
              {/* TOOLBAR */}
              <div className="bg-[#1e293b] p-4 rounded-xl border border-[#334155] flex justify-between items-center shadow-lg">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Package className="w-5 h-5 text-blue-500" />
                  Product Catalog Inventory (CMS)
                </h3>
                <button
                  onClick={() => {
                    setEditingProduct(null);
                    setIsProductFormOpen(true);
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition shadow-md shadow-blue-900/30"
                >
                  + Add New Product
                </button>
              </div>

              {/* PRODUCT FORM OR LIST */}
              {isProductFormOpen ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.target;
                    const payload = {
                      name: form.prodName.value,
                      priceText: form.prodPrice.value,
                      description: form.prodDesc.value,
                      pdf: form.prodPdf.value,
                      video: form.prodVideo.value,
                      priority: Number(form.prodPriority.value) || 0,
                      keywords: form.prodKeywords.value.split(",").map(k => k.trim()).filter(Boolean),
                      active: form.prodActive.checked,
                      images: form.prodImages.value.split(",").map(img => img.trim()).filter(Boolean)
                    };
                    if (editingProduct) {
                      updateProductMutation.mutate({ id: editingProduct._id, payload });
                    } else {
                      createProductMutation.mutate(payload);
                    }
                    setIsProductFormOpen(false);
                    setEditingProduct(null);
                  }}
                  className="bg-[#1e293b] p-6 rounded-xl border border-[#334155] space-y-4 shadow-lg"
                >
                  <h4 className="font-bold text-white border-b border-[#334155] pb-2">
                    {editingProduct ? "Edit Product Details" : "Add New Catalog Product"}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Product Name *</label>
                      <input
                        type="text"
                        name="prodName"
                        required
                        defaultValue={editingProduct?.name || ""}
                        className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Price Text</label>
                      <input
                        type="text"
                        name="prodPrice"
                        placeholder="e.g. ₹5,000 / sq meter"
                        defaultValue={editingProduct?.priceText || ""}
                        className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Description</label>
                    <textarea
                      name="prodDesc"
                      rows="3"
                      defaultValue={editingProduct?.description || ""}
                      className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">PDF Link / Path</label>
                      <input
                        type="text"
                        name="prodPdf"
                        placeholder="e.g. /uploads/catalogs/fire_doors.pdf"
                        defaultValue={editingProduct?.pdf || ""}
                        className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Video Link / URL</label>
                      <input
                        type="text"
                        name="prodVideo"
                        placeholder="e.g. https://youtube.com/..."
                        defaultValue={editingProduct?.video || ""}
                        className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Priority Order</label>
                      <input
                        type="number"
                        name="prodPriority"
                        defaultValue={editingProduct?.priority || 0}
                        className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Keywords (comma separated)</label>
                      <input
                        type="text"
                        name="prodKeywords"
                        placeholder="fire, door, wooden, cbri"
                        defaultValue={editingProduct?.keywords?.join(", ") || ""}
                        className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Image URLs (comma separated)</label>
                    <input
                      type="text"
                      name="prodImages"
                      placeholder="https://image1.jpg, https://image2.jpg"
                      defaultValue={editingProduct?.images?.join(", ") || ""}
                      className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      name="prodActive"
                      id="prodActive"
                      defaultChecked={editingProduct ? editingProduct.active : true}
                      className="w-4 h-4 text-blue-600 bg-slate-900 border-slate-700 rounded focus:ring-blue-500"
                    />
                    <label htmlFor="prodActive" className="text-sm font-semibold text-slate-300 cursor-pointer">
                      Mark Product as Active / In-Stock
                    </label>
                  </div>

                  <div className="flex gap-3 justify-end pt-4 border-t border-[#334155]">
                    <button
                      type="button"
                      onClick={() => {
                        setIsProductFormOpen(false);
                        setEditingProduct(null);
                      }}
                      className="px-4 py-2 bg-[#334155] hover:bg-slate-700 text-white font-semibold rounded-lg text-sm transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-sm transition"
                    >
                      Save Product
                    </button>
                  </div>
                </form>
              ) : (
                <div className="bg-[#1e293b] rounded-xl border border-[#334155] overflow-hidden shadow-lg">
                  {isProductsLoading ? (
                    <div className="flex items-center justify-center h-64">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                    </div>
                  ) : products?.length === 0 ? (
                    <div className="text-center py-12 text-slate-500">
                      No products configured. Click "+ Add New Product" to start building your catalogue.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#0f172a]/50 text-slate-400 font-semibold uppercase text-xs border-b border-[#334155]">
                            <th className="px-6 py-4">Name & Description</th>
                            <th className="px-6 py-4">Price Info</th>
                            <th className="px-6 py-4">Priority</th>
                            <th className="px-6 py-4">Keywords</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4">Version</th>
                            <th className="px-6 py-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#334155] text-sm">
                          {products?.map((prod) => (
                            <tr key={prod._id} className="hover:bg-slate-800/30 transition">
                              <td className="px-6 py-4">
                                <div>
                                  <div className="font-semibold text-white">{prod.name}</div>
                                  <div className="text-xs text-slate-400 truncate max-w-xs">{prod.description || "No description"}</div>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-slate-300 font-medium">{prod.priceText || "N/A"}</td>
                              <td className="px-6 py-4 text-slate-400 font-mono">{prod.priority}</td>
                              <td className="px-6 py-4">
                                <div className="flex flex-wrap gap-1">
                                  {prod.keywords?.map((k, idx) => (
                                    <span key={idx} className="bg-slate-900 text-slate-400 px-2 py-0.5 rounded text-[10px] border border-slate-700">
                                      {k}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <span className={`px-2 py-0.5 rounded text-xs font-semibold ${prod.active ? "bg-emerald-950 text-emerald-400 border border-emerald-500/30" : "bg-red-950 text-red-400 border border-red-500/30"}`}>
                                  {prod.active ? "Active" : "Inactive"}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-slate-400 font-mono">v{prod.version || 1}</td>
                              <td className="px-6 py-4 text-right space-x-2">
                                <button
                                  onClick={() => {
                                    setEditingProduct(prod);
                                    setIsProductFormOpen(true);
                                  }}
                                  className="text-xs bg-[#334155] hover:bg-slate-700 text-white font-semibold px-3 py-1.5 rounded transition"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => {
                                    if (confirm(`Are you sure you want to delete ${prod.name}?`)) {
                                      deleteProductMutation.mutate(prod._id);
                                    }
                                  }}
                                  className="text-xs bg-red-950 text-red-400 hover:bg-red-900 font-semibold px-3 py-1.5 rounded transition"
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: TEMPLATES */}
          {activeTab === "templates" && (
            <div className="space-y-6">
              <div className="bg-[#1e293b] p-4 rounded-xl border border-[#334155] flex justify-between items-center shadow-lg">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-500" />
                  WhatsApp Message Templates Resolver
                </h3>
                <button
                  onClick={() => { setEditingTemplate(null); setIsTemplateFormOpen(true); }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition shadow-md shadow-blue-900/30"
                >
                  + Create Welcome/Followup Template
                </button>
              </div>

              {isTemplateFormOpen ? (
                <form onSubmit={handleSaveTemplate} className="bg-[#1e293b] p-6 rounded-xl border border-[#334155] space-y-4 shadow-lg">
                  <h4 className="text-md font-bold text-white mb-2">{editingTemplate ? "Edit Template Mapping" : "New Template Mapping"}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Source / Platform</label>
                      <select name="tplSource" defaultValue={editingTemplate?.source || "GOOGLE"} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500">
                        <option value="INDIAMART">IndiaMART</option>
                        <option value="GOOGLE">Google Ads</option>
                        <option value="FACEBOOK">Facebook Lead Ads</option>
                        <option value="WEBSITE">Website Form</option>
                        <option value="CRM">Manual CRM Entry</option>
                        <option value="DEFAULT">Default / Catch-all</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Campaign Identifier</label>
                      <input type="text" name="tplCampaign" placeholder="e.g. EV_JULY or DEFAULT" defaultValue={editingTemplate?.campaign || "DEFAULT"} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" required />
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Conversation Stage</label>
                      <select name="tplStage" defaultValue={editingTemplate?.stage || "WELCOME"} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500">
                        <option value="WELCOME">Welcome (First message)</option>
                        <option value="FOLLOW_UP">Follow-up</option>
                        <option value="REMINDER">Reminder</option>
                        <option value="QUOTE">Quote</option>
                        <option value="ORDER_CONFIRMATION">Order Confirmation</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">WhatsApp Template Name (Meta)</label>
                      <input type="text" name="tplTemplate" placeholder="e.g. google_ads_welcome" defaultValue={editingTemplate?.whatsappTemplate || ""} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" required />
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Language Code</label>
                      <input type="text" name="tplLanguage" placeholder="en" defaultValue={editingTemplate?.language || "en"} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" required />
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Dynamic Variables (comma separated)</label>
                      <input type="text" name="tplVariables" placeholder="customerName, companyName, executiveName" defaultValue={editingTemplate?.variables?.join(", ") || ""} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <input type="checkbox" name="tplActive" id="tplActive" defaultChecked={editingTemplate ? editingTemplate.active : true} className="w-4 h-4 text-blue-600 bg-slate-900 border-slate-700 rounded focus:ring-blue-500" />
                    <label htmlFor="tplActive" className="text-sm font-semibold text-slate-300 cursor-pointer">Mark template as Active</label>
                  </div>
                  <div className="flex gap-3 justify-end pt-4 border-t border-[#334155]">
                    <button type="button" onClick={() => { setIsTemplateFormOpen(false); setEditingTemplate(null); }} className="px-4 py-2 bg-[#334155] hover:bg-slate-700 text-white font-semibold rounded-lg text-sm transition">Cancel</button>
                    <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-sm transition">Save Template</button>
                  </div>
                </form>
              ) : (
                <div className="bg-[#1e293b] rounded-xl border border-[#334155] overflow-hidden shadow-lg">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#0f172a]/50 text-slate-400 font-semibold uppercase text-xs border-b border-[#334155]">
                          <th className="px-6 py-4">Platform Source</th>
                          <th className="px-6 py-4">Campaign</th>
                          <th className="px-6 py-4">Stage</th>
                          <th className="px-6 py-4">Meta Template Name</th>
                          <th className="px-6 py-4">Language</th>
                          <th className="px-6 py-4">Variables</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#334155] text-sm">
                        {templates.map((tpl) => (
                          <tr key={tpl._id} className="hover:bg-slate-800/30 transition text-slate-300">
                            <td className="px-6 py-4 font-semibold text-white">{tpl.source}</td>
                            <td className="px-6 py-4 font-mono text-xs">{tpl.campaign}</td>
                            <td className="px-6 py-4 text-xs font-semibold">{tpl.stage}</td>
                            <td className="px-6 py-4 text-blue-400 font-mono">{tpl.whatsappTemplate}</td>
                            <td className="px-6 py-4 uppercase font-mono text-xs">{tpl.language}</td>
                            <td className="px-6 py-4 text-xs text-slate-400">{tpl.variables?.join(", ") || "None"}</td>
                            <td className="px-6 py-4">
                              <span className={`px-2 py-0.5 rounded text-xs font-semibold ${tpl.active ? "bg-emerald-950 text-emerald-400 border border-emerald-500/30" : "bg-red-950 text-red-400 border border-red-500/30"}`}>{tpl.active ? "Active" : "Inactive"}</span>
                            </td>
                            <td className="px-6 py-4 text-right space-x-2">
                              <button onClick={() => { setEditingTemplate(tpl); setIsTemplateFormOpen(true); }} className="text-xs bg-[#334155] hover:bg-slate-700 text-white font-semibold px-2 py-1 rounded transition">Edit</button>
                              <button onClick={async () => { if (confirm("Delete template?")) { await axios.delete(`/admin/templates/${tpl._id}`, { headers: authHeaders }); fetchTemplates(); } }} className="text-xs bg-red-950 text-red-400 hover:bg-red-900 font-semibold px-2 py-1 rounded transition">Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: AI PROMPTS */}
          {activeTab === "prompts" && (
            <div className="space-y-6">
              <div className="bg-[#1e293b] p-4 rounded-xl border border-[#334155] flex justify-between items-center shadow-lg">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Bot className="w-5 h-5 text-blue-500" />
                  Google Gemini Context Prompt configurations
                </h3>
                <button
                  onClick={() => { setEditingPrompt(null); setIsPromptFormOpen(true); }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition shadow-md shadow-blue-900/30"
                >
                  + Add AI Prompt Behavior
                </button>
              </div>

              {isPromptFormOpen ? (
                <form onSubmit={handleSavePrompt} className="bg-[#1e293b] p-6 rounded-xl border border-[#334155] space-y-4 shadow-lg">
                  <h4 className="text-md font-bold text-white mb-2">{editingPrompt ? "Edit AI Prompt" : "New AI Prompt"}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Platform Source</label>
                      <select name="pmpSource" defaultValue={editingPrompt?.source || "GOOGLE"} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500">
                        <option value="INDIAMART">IndiaMART</option>
                        <option value="GOOGLE">Google Ads</option>
                        <option value="FACEBOOK">Facebook Lead Ads</option>
                        <option value="WEBSITE">Website Form</option>
                        <option value="CRM">Manual CRM Entry</option>
                        <option value="DEFAULT">Default / Catch-all</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Campaign Identifier</label>
                      <input type="text" name="pmpCampaign" placeholder="e.g. EV_JULY or DEFAULT" defaultValue={editingPrompt?.campaign || "DEFAULT"} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" required />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Model Name</label>
                      <input type="text" name="pmpModel" placeholder="gemini-2.5-flash" defaultValue={editingPrompt?.model || "gemini-2.5-flash"} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" required />
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Temperature (0.0 - 1.0)</label>
                      <input type="number" step="0.1" min="0" max="1" name="pmpTemp" defaultValue={editingPrompt?.temperature !== undefined ? editingPrompt.temperature : 0.3} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" required />
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Max Output Tokens</label>
                      <input type="number" name="pmpMaxTokens" defaultValue={editingPrompt?.maxTokens || 800} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" required />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">System instructions (Prompts Context)</label>
                    <textarea name="pmpInstruction" rows="6" placeholder="You are the friendly, helpful assistant..." defaultValue={editingPrompt?.systemInstruction || ""} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" required></textarea>
                  </div>
                  <div className="flex items-center gap-3">
                    <input type="checkbox" name="pmpActive" id="pmpActive" defaultChecked={editingPrompt ? editingPrompt.active : true} className="w-4 h-4 text-blue-600 bg-slate-900 border-slate-700 rounded focus:ring-blue-500" />
                    <label htmlFor="pmpActive" className="text-sm font-semibold text-slate-300 cursor-pointer">Mark active</label>
                  </div>
                  <div className="flex gap-3 justify-end pt-4 border-t border-[#334155]">
                    <button type="button" onClick={() => { setIsPromptFormOpen(false); setEditingPrompt(null); }} className="px-4 py-2 bg-[#334155] hover:bg-slate-700 text-white font-semibold rounded-lg text-sm transition">Cancel</button>
                    <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-sm transition">Save AI Prompt</button>
                  </div>
                </form>
              ) : (
                <div className="bg-[#1e293b] rounded-xl border border-[#334155] overflow-hidden shadow-lg">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#0f172a]/50 text-slate-400 font-semibold uppercase text-xs border-b border-[#334155]">
                          <th className="px-6 py-4">Platform Source</th>
                          <th className="px-6 py-4">Campaign</th>
                          <th className="px-6 py-4">Gemini Model</th>
                          <th className="px-6 py-4">Temp</th>
                          <th className="px-6 py-4">Tokens</th>
                          <th className="px-6 py-4">System Instruction</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#334155] text-sm">
                        {prompts.map((p) => (
                          <tr key={p._id} className="hover:bg-slate-800/30 transition text-slate-300">
                            <td className="px-6 py-4 font-semibold text-white">{p.source}</td>
                            <td className="px-6 py-4 font-mono text-xs">{p.campaign}</td>
                            <td className="px-6 py-4 font-mono text-xs text-blue-400">{p.model}</td>
                            <td className="px-6 py-4 font-mono text-xs">{p.temperature}</td>
                            <td className="px-6 py-4 font-mono text-xs">{p.maxTokens}</td>
                            <td className="px-6 py-4 text-xs text-slate-400 max-w-xs truncate">{p.systemInstruction}</td>
                            <td className="px-6 py-4">
                              <span className={`px-2 py-0.5 rounded text-xs font-semibold ${p.active ? "bg-emerald-950 text-emerald-400 border border-emerald-500/30" : "bg-red-950 text-red-400 border border-red-500/30"}`}>{p.active ? "Active" : "Inactive"}</span>
                            </td>
                            <td className="px-6 py-4 text-right space-x-2">
                              <button onClick={() => { setEditingPrompt(p); setIsPromptFormOpen(true); }} className="text-xs bg-[#334155] hover:bg-slate-700 text-white font-semibold px-2 py-1 rounded transition">Edit</button>
                              <button onClick={async () => { if (confirm("Delete Prompt?")) { await axios.delete(`/admin/prompts/${p._id}`, { headers: authHeaders }); fetchPrompts(); } }} className="text-xs bg-red-950 text-red-400 hover:bg-red-900 font-semibold px-2 py-1 rounded transition">Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: EXECUTIVES */}
          {activeTab === "executives" && (
            <div className="space-y-6">
              <div className="bg-[#1e293b] p-4 rounded-xl border border-[#334155] flex justify-between items-center shadow-lg">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-500" />
                  Sales Executives CMS Routing Manager
                </h3>
                <button
                  onClick={() => { setEditingExec(null); setIsExecFormOpen(true); }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition shadow-md shadow-blue-900/30"
                >
                  + Add Sales Executive
                </button>
              </div>

              {isExecFormOpen ? (
                <form onSubmit={handleSaveExecutive} className="bg-[#1e293b] p-6 rounded-xl border border-[#334155] space-y-4 shadow-lg">
                  <h4 className="text-md font-bold text-white mb-2">{editingExec ? "Edit Executive" : "New Executive"}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Executive Name</label>
                      <input type="text" name="excName" placeholder="Rahul Sharma" defaultValue={editingExec?.name || ""} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" required />
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">WhatsApp Phone Number</label>
                      <input type="text" name="excPhone" placeholder="e.g. 919999999999" defaultValue={editingExec?.phone || ""} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" required />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">City Location / Region</label>
                      <input type="text" name="excCity" placeholder="Bhubaneswar" defaultValue={editingExec?.city || ""} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Specializations (comma separated)</label>
                      <input type="text" name="excSpecialization" placeholder="EV, INSURANCE, ACCESSORIES" defaultValue={editingExec?.specialization?.join(", ") || ""} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <input type="checkbox" name="excActive" id="excActive" defaultChecked={editingExec ? editingExec.active : true} className="w-4 h-4 text-blue-600 bg-slate-900 border-slate-700 rounded focus:ring-blue-500" />
                    <label htmlFor="excActive" className="text-sm font-semibold text-slate-300 cursor-pointer">Mark Availability (Active for Assignments)</label>
                  </div>
                  <div className="flex gap-3 justify-end pt-4 border-t border-[#334155]">
                    <button type="button" onClick={() => { setIsExecFormOpen(false); setEditingExec(null); }} className="px-4 py-2 bg-[#334155] hover:bg-slate-700 text-white font-semibold rounded-lg text-sm transition">Cancel</button>
                    <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-sm transition">Save Executive</button>
                  </div>
                </form>
              ) : (
                <div className="bg-[#1e293b] rounded-xl border border-[#334155] overflow-hidden shadow-lg">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#0f172a]/50 text-slate-400 font-semibold uppercase text-xs border-b border-[#334155]">
                          <th className="px-6 py-4">Executive Name</th>
                          <th className="px-6 py-4">Phone Number</th>
                          <th className="px-6 py-4">City</th>
                          <th className="px-6 py-4">Current Workload</th>
                          <th className="px-6 py-4">Specialization</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#334155] text-sm">
                        {executives.map((e) => (
                          <tr key={e._id} className="hover:bg-slate-800/30 transition text-slate-300">
                            <td className="px-6 py-4 font-semibold text-white">{e.name}</td>
                            <td className="px-6 py-4 font-mono text-xs">{e.phone}</td>
                            <td className="px-6 py-4 text-xs">{e.city || "N/A"}</td>
                            <td className="px-6 py-4">
                              <span className="font-semibold text-blue-400 bg-slate-900 border border-slate-700 px-3 py-1 rounded-full font-mono text-xs">{e.currentLoad} leads</span>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex flex-wrap gap-1">
                                {e.specialization?.map((spec, i) => (
                                  <span key={i} className="bg-slate-900 border border-slate-700 text-slate-400 px-2 py-0.5 rounded text-[10px]">{spec}</span>
                                ))}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className={`px-2 py-0.5 rounded text-xs font-semibold ${e.active ? "bg-emerald-950 text-emerald-400 border border-emerald-500/30" : "bg-red-950 text-red-400 border border-red-500/30"}`}>{e.active ? "Available" : "On Leave"}</span>
                            </td>
                            <td className="px-6 py-4 text-right space-x-2">
                              <button onClick={() => { setEditingExec(e); setIsExecFormOpen(true); }} className="text-xs bg-[#334155] hover:bg-slate-700 text-white font-semibold px-2 py-1 rounded transition">Edit</button>
                              <button onClick={async () => { if (confirm("Delete Executive?")) { await axios.delete(`/admin/executives/${e._id}`, { headers: authHeaders }); fetchExecutives(); } }} className="text-xs bg-red-950 text-red-400 hover:bg-red-900 font-semibold px-2 py-1 rounded transition">Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 8: FEATURE FLAGS */}
          {activeTab === "flags" && (
            <div className="space-y-6">
              <div className="bg-[#1e293b] p-4 rounded-xl border border-[#334155] flex justify-between items-center shadow-lg">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-blue-500" />
                  Hot-Swap Config & Ingestion Switches (Feature Flags)
                </h3>
                <button
                  onClick={() => { setEditingFlag(null); setIsFlagFormOpen(true); }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition shadow-md shadow-blue-900/30"
                >
                  + Add New Flag Toggle
                </button>
              </div>

              {isFlagFormOpen ? (
                <form onSubmit={handleSaveFlag} className="bg-[#1e293b] p-6 rounded-xl border border-[#334155] space-y-4 shadow-lg">
                  <h4 className="text-md font-bold text-white mb-2">{editingFlag ? "Edit Feature Flag" : "New Feature Flag"}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Flag Key (uppercase)</label>
                      <input type="text" name="flgKey" placeholder="e.g. GOOGLE_INGEST_ENABLED" defaultValue={editingFlag?.key || ""} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" required />
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Value (boolean)</label>
                      <select name="flgValue" defaultValue={editingFlag ? String(editingFlag.value) : "true"} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500">
                        <option value="true">ENABLED (True)</option>
                        <option value="false">DISABLED (False)</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs uppercase font-semibold text-slate-400 mb-1">Description</label>
                    <input type="text" name="flgDesc" placeholder="e.g. Pause lead ingestion from Google Ads temporarily" defaultValue={editingFlag?.description || ""} className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" />
                  </div>
                  <div className="flex gap-3 justify-end pt-4 border-t border-[#334155]">
                    <button type="button" onClick={() => { setIsFlagFormOpen(false); setEditingFlag(null); }} className="px-4 py-2 bg-[#334155] hover:bg-slate-700 text-white font-semibold rounded-lg text-sm transition">Cancel</button>
                    <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-sm transition">Save Flag</button>
                  </div>
                </form>
              ) : (
                <div className="bg-[#1e293b] rounded-xl border border-[#334155] overflow-hidden shadow-lg">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#0f172a]/50 text-slate-400 font-semibold uppercase text-xs border-b border-[#334155]">
                          <th className="px-6 py-4">Flag Config Key</th>
                          <th className="px-6 py-4">Active Value</th>
                          <th className="px-6 py-4">Description</th>
                          <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#334155] text-sm">
                        {flags.map((f) => (
                          <tr key={f._id} className="hover:bg-slate-800/30 transition text-slate-300">
                            <td className="px-6 py-4 font-mono font-bold text-white text-xs">{f.key}</td>
                            <td className="px-6 py-4">
                              <span className={`px-3 py-1 rounded-full text-xs font-mono font-bold border ${f.value === true || f.value === "true" ? "bg-emerald-950 text-emerald-400 border-emerald-500/30" : "bg-red-950 text-red-400 border-red-500/30"}`}>
                                {String(f.value).toUpperCase()}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-xs text-slate-400">{f.description || "No description"}</td>
                            <td className="px-6 py-4 text-right space-x-2">
                              <button onClick={() => { setEditingFlag(f); setIsFlagFormOpen(true); }} className="text-xs bg-[#334155] hover:bg-slate-700 text-white font-semibold px-2 py-1 rounded transition">Edit</button>
                              <button onClick={async () => { if (confirm("Delete Feature Flag?")) { await axios.delete(`/admin/flags/${f._id}`, { headers: authHeaders }); fetchFlags(); } }} className="text-xs bg-red-950 text-red-400 hover:bg-red-900 font-semibold px-2 py-1 rounded transition">Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 9: DEAD LETTER QUEUE */}
          {activeTab === "failed-jobs" && (
            <div className="space-y-6">
              <div className="bg-[#1e293b] p-4 rounded-xl border border-[#334155] flex justify-between items-center shadow-lg">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-red-500 animate-pulse" />
                  Dead Letter Queue (Failed Queue Jobs Sync Manager)
                </h3>
                <button
                  onClick={fetchFailedJobs}
                  className="bg-[#334155] hover:bg-slate-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition"
                >
                  Refresh DLQ List
                </button>
              </div>

              <div className="bg-[#1e293b] rounded-xl border border-[#334155] overflow-hidden shadow-lg">
                {failedJobs.length === 0 ? (
                  <div className="text-center py-12 text-slate-500">
                    🎉 Excellent! DLQ is empty. No failed syncs detected in the background processes.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#0f172a]/50 text-slate-400 font-semibold uppercase text-xs border-b border-[#334155]">
                          <th className="px-6 py-4">Queue Name</th>
                          <th className="px-6 py-4">Job ID</th>
                          <th className="px-6 py-4">Job Name</th>
                          <th className="px-6 py-4">Failed Reason</th>
                          <th className="px-6 py-4">Failed At</th>
                          <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#334155] text-sm">
                        {failedJobs.map((job) => (
                          <tr key={job._id} className="hover:bg-slate-800/30 transition text-slate-300">
                            <td className="px-6 py-4 font-semibold text-red-400">{job.queueName}</td>
                            <td className="px-6 py-4 font-mono text-xs">{job.jobId}</td>
                            <td className="px-6 py-4 text-xs font-semibold">{job.jobName}</td>
                            <td className="px-6 py-4 text-xs text-red-300 max-w-xs truncate" title={job.failedReason}>{job.failedReason}</td>
                            <td className="px-6 py-4 font-mono text-xs">{new Date(job.failedAt).toLocaleString()}</td>
                            <td className="px-6 py-4 text-right space-x-2">
                              <button
                                onClick={async () => {
                                  try {
                                    const res = await axios.post(`/admin/failed-jobs/${job._id}/retry`, {}, { headers: authHeaders });
                                    alert(res.data.message || "Job retried successfully.");
                                    fetchFailedJobs();
                                  } catch (e) {
                                    alert(`Retry failed: ${e.response?.data?.error || e.message}`);
                                  }
                                }}
                                className="text-xs bg-emerald-950 text-emerald-400 hover:bg-emerald-900 font-semibold px-3 py-1.5 rounded transition"
                              >
                                Retry
                              </button>
                              <button
                                onClick={async () => {
                                  if (confirm("Delete this failed job report?")) {
                                    await axios.delete(`/admin/failed-jobs/${job._id}`, { headers: authHeaders });
                                    fetchFailedJobs();
                                  }
                                }}
                                className="text-xs bg-[#334155] hover:bg-slate-700 text-white font-semibold px-3 py-1.5 rounded transition"
                              >
                                Clear
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* CHAT TIMELINE SIDEBAR */}
      {isTimelineOpen && (
        <aside className="w-96 bg-[#1e293b] border-l border-[#334155] flex flex-col justify-between overflow-hidden shadow-2xl relative z-20">
          <div className="p-4 border-b border-[#334155] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-blue-500" />
              <h3 className="font-bold text-white">Chat history timeline</h3>
            </div>
            <button
              onClick={() => {
                setIsTimelineOpen(false);
                setSelectedLeadId(null);
              }}
              className="text-slate-400 hover:text-slate-100 font-bold"
            >
              ✕
            </button>
          </div>

          {/* MESSAGE LOGS BUBBLES */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#0f172a]">
            {isTimelineLoading && timelineMessages.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              </div>
            ) : timelineMessages.length === 0 ? (
              <div className="text-center text-xs text-slate-500 mt-8">No conversation logs stored.</div>
            ) : (
              <>
                {hasMoreTimeline && (
                  <div className="text-center mb-2">
                    <button
                      type="button"
                      onClick={loadMoreTimeline}
                      disabled={isTimelineLoadingMore}
                      className="text-xs text-blue-400 hover:text-blue-300 font-semibold py-1 px-3 bg-[#334155]/50 border border-[#334155] rounded-full transition disabled:opacity-50"
                    >
                      {isTimelineLoadingMore ? "Loading..." : "Load Previous Messages..."}
                    </button>
                  </div>
                )}
                {timelineMessages.map((log) => {
                  const isCustomer = log.direction === "INBOUND";
                  return (
                    <div key={log._id} className={`flex flex-col ${isCustomer ? "items-start" : "items-end"}`}>
                      <span className="text-[10px] text-slate-500 mb-0.5 px-1 uppercase tracking-wider font-semibold">
                        {log.sender} • {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <div
                        className={`max-w-[80%] rounded-xl px-4 py-2.5 text-xs shadow-md border ${
                          log.sender === "CUSTOMER"
                            ? "bg-slate-800 text-slate-100 border-[#334155]"
                            : log.sender === "HUMAN"
                            ? "bg-amber-950/70 text-amber-200 border-amber-500/30"
                            : log.sender === "SYSTEM"
                            ? "bg-slate-900/50 text-slate-400 border-slate-800 italic"
                            : "bg-blue-600 text-white border-blue-500"
                        }`}
                      >
                        {log.text || log.preview}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>

          {/* MANUAL TAKE OVER TEXT INPUT */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualMsgText.trim()) return;
              const lead = leadsData?.leads?.find((l) => l._id === selectedLeadId);
              if (!lead) return;
              sendManualMessageMutation.mutate({
                phone: lead.phone,
                message: manualMsgText
              });
            }}
            className="p-4 border-t border-[#334155] bg-[#1e293b] flex gap-2"
          >
            <input
              type="text"
              placeholder="Send message (Bot Paused)..."
              value={manualMsgText}
              onChange={(e) => setManualMsgText(e.target.value)}
              className="flex-1 bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={sendManualMessageMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-3 py-2 rounded-lg text-xs transition disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </aside>
      )}
    </div>
  );
}

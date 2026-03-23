import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { motion, AnimatePresence } from "motion/react";
import { format, addHours, parseISO, startOfToday } from "date-fns";
import { 
  Users, LayoutDashboard, BarChart3, Plus, Trash2, 
  Download, LogOut, BookOpen, MapPin, Clock, Calendar, Bell,
  UserPlus, GraduationCap, Briefcase, ChevronRight, Key, AlertCircle, Check,
  Menu, X
} from "lucide-react";

export default function Admin({ addAlert }: { addAlert: (type: "success" | "error", message: string) => void }) {
  const [activeTab, setActiveTab] = useState("manage");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [modules, setModules] = useState<any[]>([]);
  const [lectures, setLectures] = useState<any[]>([]);
  const [passwordRequests, setPasswordRequests] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ present: 0, late: 0, absent: 0 });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Form states
  const [userForm, setUserForm] = useState({ name: "", email: "", password: "", role: "student", studentId: "" });
  const [resetForm, setResetForm] = useState({ userId: "", newPassword: "" });
  const [moduleForm, setModuleForm] = useState({ name: "", code: "" });
  const [enrollForm, setEnrollForm] = useState({ studentId: "", moduleId: "" });
  const [notificationForm, setNotificationForm] = useState({ title: "", message: "", type: "info" });
  const [lectureForm, setLectureForm] = useState({ 
    moduleId: "", 
    staffId: "", 
    room: "", 
    date: format(new Date(), "yyyy-MM-dd"),
    startTime: "09:00",
    endTime: "10:00"
  });

  const fetchData = async () => {
    try {
      const [u, m, l, s, pr] = await Promise.all([
        api.get("/admin/users"),
        api.get("/admin/modules"),
        api.get("/admin/lectures"),
        api.get("/analytics/stats"),
        api.get("/admin/password-requests")
      ]);
      setUsers(u.data || []);
      setModules(m.data || []);
      setLectures(l.data || []);
      setStats(s.data || { present: 0, late: 0, absent: 0 });
      setPasswordRequests(pr.data || []);
    } catch (error) {
      console.error("Failed to fetch data", error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/admin/users", userForm);
      addAlert("success", "User created successfully!");
      setUserForm({ name: "", email: "", password: "", role: "student", studentId: "" });
      fetchData();
    } catch (error: any) {
      addAlert("error", error.response?.data?.message || "Failed to create user");
    }
  };

  const resetPassword = async (e: React.FormEvent, requestId?: string) => {
    if (e) e.preventDefault();
    try {
      await api.post("/admin/reset-password", { ...resetForm, requestId });
      addAlert("success", "Password reset successfully!");
      setResetForm({ userId: "", newPassword: "" });
      fetchData();
    } catch (error: any) {
      addAlert("error", "Failed to reset password");
    }
  };

  const createModule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/admin/modules", moduleForm);
      addAlert("success", "Module created successfully!");
      setModuleForm({ name: "", code: "" });
      fetchData();
    } catch (error: any) {
      addAlert("error", "Failed to create module");
    }
  };

  const sendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/admin/notifications", notificationForm);
      addAlert("success", "Notification sent successfully!");
      setNotificationForm({ title: "", message: "", type: "info" });
      fetchData();
    } catch (error: any) {
      addAlert("error", "Failed to send notification");
    }
  };

  const enrollStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/admin/enroll", enrollForm);
      addAlert("success", "Student enrolled successfully!");
      setEnrollForm({ studentId: "", moduleId: "" });
    } catch (error: any) {
      addAlert("error", "Failed to enroll student");
    }
  };

  const createLecture = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const start = `${lectureForm.date}T${lectureForm.startTime}`;
      const end = `${lectureForm.date}T${lectureForm.endTime}`;
      await api.post("/admin/lectures", {
        ...lectureForm,
        startTime: start,
        endTime: end
      });
      addAlert("success", "Lecture scheduled successfully!");
      setLectureForm({ ...lectureForm, moduleId: "", staffId: "", room: "" });
      fetchData();
    } catch (error: any) {
      addAlert("error", "Failed to schedule lecture");
    }
  };

  const deleteLecture = async (id: string) => {
    try {
      await api.delete(`/admin/lectures/${id}`);
      addAlert("success", "Lecture removed");
      fetchData();
    } catch (error) {
      addAlert("error", "Failed to remove lecture");
    }
  };

  const setDuration = (hours: number) => {
    const [h, m] = lectureForm.startTime.split(":").map(Number);
    const date = new Date();
    date.setHours(h, m, 0, 0);
    const endDate = addHours(date, hours);
    setLectureForm({ ...lectureForm, endTime: format(endDate, "HH:mm") });
  };

  const downloadCSV = () => {
    Promise.all([
      api.get("/attendance"),
      api.get("/admin/modules"),
      api.get("/admin/lectures")
    ]).then(([attRes, modRes, lecRes]) => {
      const records = attRes.data || [];
      const allModules = modRes.data || [];
      const allLectures = lecRes.data || [];

      // Map records to include module code
      const mappedRecords = records.map((a: any) => {
        const student = users.find(u => u.id === a.studentId);
        const lecture = allLectures.find(l => l.id === a.lectureId);
        const module = allModules.find(m => m.id === lecture?.moduleId);
        return {
          studentName: student?.name || 'Unknown',
          studentId: student?.studentId || 'N/A',
          moduleCode: module?.code || 'N/A',
          status: a.status,
          timestamp: a.timestamp
        };
      });

      // Sort by module code to group them
      mappedRecords.sort((a, b) => a.moduleCode.localeCompare(b.moduleCode));

      const csvContent = "data:text/csv;charset=utf-8," 
        + "Module Code,Student Name,Student ID,Status,Timestamp\n"
        + mappedRecords.map((r: any) => {
          return `"${r.moduleCode}","${r.studentName}","${r.studentId}",${r.status},${r.timestamp}`;
        }).join("\n");
      
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `attendance_report_${format(new Date(), "yyyy-MM-dd")}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  };

  return (
    <div className="flex min-h-screen bg-neutral-50">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-neutral-200 bg-white p-6 shadow-sm transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="mb-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-100">
              <LayoutDashboard size={20} />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-neutral-900">Admin Panel</h2>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="space-y-2">
          <button
            onClick={() => { setActiveTab("manage"); setIsSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "manage" ? "bg-indigo-50 text-indigo-600" : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            <Plus size={18} />
            Manage System
          </button>
          <button
            onClick={() => { setActiveTab("directory"); setIsSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "directory" ? "bg-indigo-50 text-indigo-600" : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            <Users size={18} />
            User Directory
          </button>
          <button
            onClick={() => { setActiveTab("analytics"); setIsSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "analytics" ? "bg-indigo-50 text-indigo-600" : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            <BarChart3 size={18} />
            Analytics
          </button>
          <button
            onClick={() => { setActiveTab("notifications"); setIsSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "notifications" ? "bg-indigo-50 text-indigo-600" : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            <Bell size={18} />
            Notifications
          </button>
          <button
            onClick={() => { setActiveTab("security"); setIsSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "security" ? "bg-indigo-50 text-indigo-600" : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            <Key size={18} />
            Forgot Password
            {passwordRequests.length > 0 && (
              <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                {passwordRequests.length}
              </span>
            )}
          </button>
        </nav>

        <div className="absolute bottom-6 left-6 right-6">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-rose-500 transition-all hover:bg-rose-50"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64">
        <div className="p-6 lg:p-10">
          <div className="mb-8 flex items-center gap-4">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="rounded-xl border border-neutral-200 bg-white p-2 text-neutral-500 shadow-sm hover:bg-neutral-50 lg:hidden"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-neutral-900">
                {activeTab === "manage" ? "Manage System" : 
                 activeTab === "directory" ? "User Directory" : 
                 activeTab === "analytics" ? "Analytics Dashboard" : "Security Center"}
              </h1>
              <p className="text-neutral-500">
                {activeTab === "manage" ? "Configure users, modules, and schedules" : 
                 activeTab === "directory" ? "View and manage all system users" : 
                 activeTab === "analytics" ? "Real-time attendance insights" : "Handle password reset requests"}
              </p>
            </div>
            {activeTab === "analytics" && (
              <button
                onClick={downloadCSV}
                className="ml-auto flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700 shadow-sm border border-neutral-200 hover:bg-neutral-50"
              >
                <Download size={18} />
                Export CSV
              </button>
            )}
          </div>

          <AnimatePresence mode="wait">
            {activeTab === "manage" && (
              <motion.div
                key="manage"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 gap-8 lg:grid-cols-2"
              >
                {/* User Creation */}
                <section className="rounded-2xl bg-white p-8 shadow-sm border border-neutral-100">
                  <div className="mb-6 flex items-center gap-3">
                    <UserPlus className="text-indigo-600" size={24} />
                    <h3 className="text-lg font-bold text-neutral-900">Create User</h3>
                  </div>
                  <form onSubmit={createUser} className="space-y-4">
                  <input
                    placeholder="Full Name"
                    required
                    value={userForm.name}
                    onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                  />
                  <input
                    type="email"
                    placeholder="Email Address"
                    required
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                  />
                  <input
                    type="password"
                    placeholder="Password"
                    required
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                  />
                  <select
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                  >
                    <option value="student">Student</option>
                    <option value="staff">Staff (Lecturer)</option>
                    <option value="admin">Admin</option>
                  </select>
                  {userForm.role === "student" && (
                    <input
                      placeholder="Student ID (Unique)"
                      required
                      value={userForm.studentId}
                      onChange={(e) => setUserForm({ ...userForm, studentId: e.target.value })}
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                    />
                  )}
                  <button className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700">
                    Register User
                  </button>
                </form>
              </section>

              {/* Module Creation */}
              <section className="rounded-2xl bg-white p-8 shadow-sm border border-neutral-100">
                <div className="mb-6 flex items-center gap-3">
                  <BookOpen className="text-indigo-600" size={24} />
                  <h3 className="text-lg font-bold text-neutral-900">Manage Modules</h3>
                </div>
                <form onSubmit={createModule} className="mb-8 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <input
                      placeholder="Module Name"
                      required
                      value={moduleForm.name}
                      onChange={(e) => setModuleForm({ ...moduleForm, name: e.target.value })}
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                    />
                    <input
                      placeholder="Module Code (e.g. COMP101)"
                      required
                      value={moduleForm.code}
                      onChange={(e) => setModuleForm({ ...moduleForm, code: e.target.value })}
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                    />
                  </div>
                  <button className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700">
                    Create Module
                  </button>
                </form>

                <div className="mb-4 flex items-center gap-3">
                  <GraduationCap className="text-indigo-600" size={24} />
                  <h3 className="text-lg font-bold text-neutral-900">Enroll Student</h3>
                </div>
                <form onSubmit={enrollStudent} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <select
                      required
                      value={enrollForm.studentId}
                      onChange={(e) => setEnrollForm({ ...enrollForm, studentId: e.target.value })}
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                    >
                      <option value="">Select Student</option>
                      {users.filter(u => u.role === "student").map(u => (
                        <option key={u.id} value={u.id}>{u.name}</option>
                      ))}
                    </select>
                    <select
                      required
                      value={enrollForm.moduleId}
                      onChange={(e) => setEnrollForm({ ...enrollForm, moduleId: e.target.value })}
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                    >
                      <option value="">Select Module</option>
                      {modules.map(m => (
                        <option key={m.id} value={m.id}>{m.code} - {m.name}</option>
                      ))}
                    </select>
                  </div>
                  <button className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700">
                    Enroll Student
                  </button>
                </form>
              </section>

              {/* Lecture Scheduling */}
              <section className="rounded-2xl bg-white p-8 shadow-sm border border-neutral-100 lg:col-span-2">
                <div className="mb-8 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                      <Calendar size={24} />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-neutral-900">Schedule Lecture</h3>
                      <p className="text-sm text-neutral-500">Plan and assign new class sessions</p>
                    </div>
                  </div>
                </div>

                <form onSubmit={createLecture} className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                  {/* Left Column: Basic Info */}
                  <div className="space-y-6 lg:col-span-4">
                    <div className="space-y-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-400">Module</label>
                        <select
                          required
                          value={lectureForm.moduleId}
                          onChange={(e) => setLectureForm({ ...lectureForm, moduleId: e.target.value })}
                          className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                        >
                          <option value="">Select Module</option>
                          {modules.map(m => (
                            <option key={m.id} value={m.id}>{m.code} - {m.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-400">Lecturer</label>
                        <select
                          required
                          value={lectureForm.staffId}
                          onChange={(e) => setLectureForm({ ...lectureForm, staffId: e.target.value })}
                          className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                        >
                          <option value="">Select Staff</option>
                          {users.filter(u => u.role === "staff").map(u => (
                            <option key={u.id} value={u.id}>{u.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-400">Location</label>
                        <div className="relative">
                          <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
                          <input
                            placeholder="Room Number (e.g. Lab 402)"
                            required
                            value={lectureForm.room}
                            onChange={(e) => setLectureForm({ ...lectureForm, room: e.target.value })}
                            className="w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-11 pr-4 py-3 text-sm outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Middle Column: Date & Time */}
                  <div className="space-y-6 lg:col-span-5">
                    <div className="rounded-2xl bg-neutral-50 p-6">
                      <div className="mb-6">
                        <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-neutral-400">Date</label>
                        <input
                          type="date"
                          required
                          min={format(new Date(), "yyyy-MM-dd")}
                          value={lectureForm.date}
                          onChange={(e) => setLectureForm({ ...lectureForm, date: e.target.value })}
                          className="w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm font-medium outline-none transition-all focus:border-indigo-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-neutral-400">Start</label>
                          <div className="relative">
                            <Clock className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
                            <input
                              type="time"
                              required
                              value={lectureForm.startTime}
                              onChange={(e) => setLectureForm({ ...lectureForm, startTime: e.target.value })}
                              className="w-full rounded-xl border border-neutral-200 bg-white pl-11 pr-4 py-3 text-sm font-medium outline-none transition-all focus:border-indigo-500"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-neutral-400">End</label>
                          <div className="relative">
                            <Clock className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
                            <input
                              type="time"
                              required
                              value={lectureForm.endTime}
                              onChange={(e) => setLectureForm({ ...lectureForm, endTime: e.target.value })}
                              className="w-full rounded-xl border border-neutral-200 bg-white pl-11 pr-4 py-3 text-sm font-medium outline-none transition-all focus:border-indigo-500"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-6">
                        <label className="mb-3 block text-xs font-bold uppercase tracking-wider text-neutral-400">Quick Duration</label>
                        <div className="flex gap-2">
                          {[1, 1.5, 2, 3].map(h => (
                            <button
                              key={h}
                              type="button"
                              onClick={() => setDuration(h)}
                              className="flex-1 rounded-xl border border-neutral-200 bg-white py-2 text-xs font-bold text-neutral-600 transition-all hover:border-indigo-500 hover:text-indigo-600 active:scale-95"
                            >
                              {h}h
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Submit */}
                  <div className="flex flex-col justify-end lg:col-span-3">
                    <button className="group relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl bg-indigo-600 py-10 text-white shadow-xl shadow-indigo-100 transition-all hover:bg-indigo-700 active:scale-95">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 transition-transform group-hover:scale-110">
                        <Plus size={24} />
                      </div>
                      <span className="text-sm font-bold">Schedule Now</span>
                      <div className="absolute -bottom-4 -right-4 h-24 w-24 rounded-full bg-white/10 blur-2xl transition-all group-hover:scale-150" />
                    </button>
                  </div>
                </form>

                <div className="mt-10 overflow-hidden rounded-xl border border-neutral-100">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-neutral-50 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      <tr>
                        <th className="px-6 py-4">Module</th>
                        <th className="px-6 py-4">Staff</th>
                        <th className="px-6 py-4">Room</th>
                        <th className="px-6 py-4">Time</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {lectures.map((l: any) => {
                        const mod = modules.find(m => m.id === l.moduleId);
                        const staff = users.find(u => u.id === l.staffId);
                        return (
                          <tr key={l.id} className="hover:bg-neutral-50 transition-colors">
                            <td className="px-6 py-4 font-medium">{mod?.code} - {mod?.name}</td>
                            <td className="px-6 py-4">{staff?.name}</td>
                            <td className="px-6 py-4">{l.room}</td>
                            <td className="px-6 py-4 text-neutral-500">
                              {new Date(l.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - 
                              {new Date(l.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button onClick={() => deleteLecture(l.id)} className="text-rose-500 hover:text-rose-700">
                                <Trash2 size={18} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </motion.div>
          )}

          {activeTab === "security" && (
            <motion.div
              key="security"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid grid-cols-1 gap-8 lg:grid-cols-2"
            >
              {/* Password Requests */}
              <section className="rounded-2xl bg-white p-8 shadow-sm border border-neutral-100">
                <div className="mb-6 flex items-center gap-3">
                  <AlertCircle className="text-rose-500" size={24} />
                  <h3 className="text-lg font-bold text-neutral-900">Forgot Password Requests</h3>
                </div>
                <div className="space-y-4">
                  {passwordRequests.length === 0 ? (
                    <p className="text-center py-10 text-neutral-400 text-sm italic">No pending requests</p>
                  ) : (
                    passwordRequests.map(req => (
                      <div key={req.id} className="rounded-xl border border-neutral-100 p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-bold text-neutral-900">{req.userName}</p>
                            <p className="text-xs text-neutral-500">{req.userEmail} ({req.userRole})</p>
                          </div>
                          <span className="text-[10px] text-neutral-400">{new Date(req.timestamp).toLocaleDateString()}</span>
                        </div>
                        <div className="flex gap-2">
                          <input 
                            type="password"
                            placeholder="New Password"
                            className="flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none"
                            onChange={(e) => setResetForm({ userId: req.userId, newPassword: e.target.value })}
                          />
                          <button 
                            onClick={(e) => resetPassword(e as any, req.id)}
                            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                          >
                            Reset
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* Manual Reset */}
              <section className="rounded-2xl bg-white p-8 shadow-sm border border-neutral-100">
                <div className="mb-6 flex items-center gap-3">
                  <Key className="text-indigo-600" size={24} />
                  <h3 className="text-lg font-bold text-neutral-900">Manual Password Reset</h3>
                </div>
                <form onSubmit={resetPassword} className="space-y-4">
                  <select
                    required
                    value={resetForm.userId}
                    onChange={(e) => setResetForm({ ...resetForm, userId: e.target.value })}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                  >
                    <option value="">Select User</option>
                    {users.map(u => (
                      <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                    ))}
                  </select>
                  <input
                    type="password"
                    placeholder="New Password"
                    required
                    value={resetForm.newPassword}
                    onChange={(e) => setResetForm({ ...resetForm, newPassword: e.target.value })}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                  />
                  <button className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700">
                    Reset Password
                  </button>
                </form>
              </section>
            </motion.div>
          )}

          {activeTab === "directory" && (
            <motion.div
              key="directory"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                {/* Staff List */}
                <section className="rounded-2xl bg-white p-8 shadow-sm border border-neutral-100">
                  <div className="mb-6 flex items-center gap-3">
                    <Briefcase className="text-indigo-600" size={24} />
                    <h3 className="text-lg font-bold text-neutral-900">Staff Directory</h3>
                  </div>
                  <div className="space-y-4">
                    {users.filter(u => u.role === "staff").map(u => (
                      <div key={u.id} className="flex items-center justify-between rounded-xl border border-neutral-100 p-4">
                        <div>
                          <p className="font-bold text-neutral-900">{u.name}</p>
                          <p className="text-xs text-neutral-500">{u.email}</p>
                        </div>
                        <span className="rounded-full bg-indigo-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600">Lecturer</span>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Student List */}
                <section className="rounded-2xl bg-white p-8 shadow-sm border border-neutral-100">
                  <div className="mb-6 flex items-center gap-3">
                    <GraduationCap className="text-indigo-600" size={24} />
                    <h3 className="text-lg font-bold text-neutral-900">Student Directory</h3>
                  </div>
                  <div className="space-y-4">
                    {users.filter(u => u.role === "student").map(u => (
                      <div key={u.id} className="flex items-center justify-between rounded-xl border border-neutral-100 p-4">
                        <div>
                          <p className="font-bold text-neutral-900">{u.name}</p>
                          <p className="text-xs text-neutral-500">{u.email}</p>
                        </div>
                        <span className="rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600">Student</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </motion.div>
          )}

          {activeTab === "analytics" && (
            <motion.div
              key="analytics"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                <div className="rounded-2xl bg-emerald-500 p-8 text-white shadow-lg shadow-emerald-100">
                  <p className="text-sm font-bold uppercase tracking-wider opacity-80">Total Present</p>
                  <h4 className="mt-2 text-5xl font-black">{stats.present}</h4>
                </div>
                <div className="rounded-2xl bg-amber-500 p-8 text-white shadow-lg shadow-amber-100">
                  <p className="text-sm font-bold uppercase tracking-wider opacity-80">Total Late</p>
                  <h4 className="mt-2 text-5xl font-black">{stats.late}</h4>
                </div>
                <div className="rounded-2xl bg-rose-500 p-8 text-white shadow-lg shadow-rose-100">
                  <p className="text-sm font-bold uppercase tracking-wider opacity-80">Total Absent</p>
                  <h4 className="mt-2 text-5xl font-black">{stats.absent}</h4>
                </div>
              </div>

              <div className="flex justify-center pt-10">
                <button
                  onClick={downloadCSV}
                  className="flex items-center gap-3 rounded-2xl bg-neutral-900 px-8 py-4 text-sm font-bold text-white shadow-xl transition-all hover:bg-neutral-800 active:scale-95"
                >
                  <Download size={20} />
                  Download Attendance Report (CSV)
                </button>
              </div>
            </motion.div>
          )}

          {activeTab === "notifications" && (
            <motion.div
              key="notifications"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-2xl mx-auto"
            >
              <section className="rounded-2xl bg-white p-8 shadow-sm border border-neutral-100">
                <div className="mb-6 flex items-center gap-3">
                  <Bell className="text-indigo-600" size={24} />
                  <h3 className="text-lg font-bold text-neutral-900">Send System Notification</h3>
                </div>
                <form onSubmit={sendNotification} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">Title</label>
                    <input
                      placeholder="e.g. Holiday Reminder"
                      required
                      value={notificationForm.title}
                      onChange={(e) => setNotificationForm({ ...notificationForm, title: e.target.value })}
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">Message</label>
                    <textarea
                      placeholder="Enter the notification message..."
                      required
                      rows={4}
                      value={notificationForm.message}
                      onChange={(e) => setNotificationForm({ ...notificationForm, message: e.target.value })}
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">Type</label>
                    <div className="flex gap-4">
                      {["info", "warning", "success"].map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setNotificationForm({ ...notificationForm, type })}
                          className={`flex-1 rounded-xl py-2 text-xs font-bold capitalize transition-all border ${
                            notificationForm.type === type 
                              ? "bg-indigo-600 border-indigo-600 text-white" 
                              : "bg-white border-neutral-200 text-neutral-500 hover:bg-neutral-50"
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700 mt-4">
                    Send Notification
                  </button>
                </form>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  </div>
);
}

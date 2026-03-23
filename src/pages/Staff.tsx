import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { motion, AnimatePresence } from "motion/react";
import { 
  LayoutDashboard, ClipboardCheck, LogOut, 
  Clock, MapPin, User, Check, X, AlertCircle, Menu, Bell
} from "lucide-react";

export default function Staff({ addAlert }: { addAlert: (type: "success" | "error", message: string) => void }) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [lectures, setLectures] = useState<any[]>([]);
  const [modules, setModules] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [selectedLecture, setSelectedLecture] = useState("");
  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      const [l, m, u, a, n] = await Promise.all([
        api.get("/staff/lectures"),
        api.get("/admin/modules"),
        api.get("/admin/users"),
        api.get("/attendance"),
        api.get("/notifications")
      ]);
      setLectures(l.data || []);
      setModules(m.data || []);
      setStudents((u.data || []).filter((user: any) => user.role === "student"));
      setAttendance(a.data || []);
      setNotifications(n.data || []);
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

  const markAttendance = async (studentId: string, status: string) => {
    if (!selectedLecture) {
      addAlert("error", "Please select a lecture first.");
      return;
    }
    try {
      await api.post("/attendance", { lectureId: selectedLecture, studentId, status });
      addAlert("success", "Attendance marked!");
      fetchData();
    } catch (error) {
      addAlert("error", "Failed to mark attendance");
    }
  };

  const getAttendanceStatus = (studentId: string) => {
    const record = attendance.find(a => a.lectureId === selectedLecture && a.studentId === studentId);
    return record?.status;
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
              <ClipboardCheck size={20} />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-neutral-900">Staff Portal</h2>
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
            onClick={() => { setActiveTab("dashboard"); setIsSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "dashboard" ? "bg-indigo-50 text-indigo-600" : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            <LayoutDashboard size={18} />
            My Dashboard
          </button>
          <button
            onClick={() => { setActiveTab("attendance"); setIsSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "attendance" ? "bg-indigo-50 text-indigo-600" : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            <ClipboardCheck size={18} />
            Mark Attendance
          </button>
          <button
            onClick={() => { setActiveTab("notifications"); setIsSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "notifications" ? "bg-indigo-50 text-indigo-600" : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            <Bell size={18} />
            Notifications
            {notifications.length > 0 && (
              <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                {notifications.length}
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
                {activeTab === "dashboard" ? "Staff Dashboard" : activeTab === "attendance" ? "Mark Attendance" : "System Notifications"}
              </h1>
              <p className="text-neutral-500">
                {activeTab === "dashboard" ? "Manage your lectures and student attendance" : activeTab === "attendance" ? "Record student presence for selected lecture" : "Important updates from the administration"}
              </p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {activeTab === "dashboard" && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
              <h3 className="text-2xl font-bold text-neutral-900">My Teaching Schedule</h3>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {lectures.map((l: any) => {
                  const mod = modules.find(m => m.id === l.moduleId);
                  return (
                    <div key={l.id} className="rounded-2xl bg-white p-6 shadow-sm border border-neutral-100">
                      <div className="mb-4 flex items-center justify-between">
                        <span className="rounded-lg bg-indigo-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                          {mod?.code}
                        </span>
                        <span className="text-xs font-medium text-neutral-400">ID: {l.id.slice(-4)}</span>
                      </div>
                      <h4 className="text-lg font-bold text-neutral-900">{mod?.name}</h4>
                      <div className="mt-4 space-y-3">
                        <div className="flex items-center gap-3 text-sm text-neutral-500">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-50 text-neutral-400">
                            <MapPin size={16} />
                          </div>
                          <span className="font-medium">Room {l.room}</span>
                        </div>
                        <div className="flex items-center gap-3 text-sm text-neutral-500">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-500">
                            <Clock size={16} />
                          </div>
                          <span className="font-bold text-indigo-600">
                            {new Date(l.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - 
                            {new Date(l.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {activeTab === "attendance" && (
            <motion.div
              key="attendance"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-bold text-neutral-900">Mark Attendance</h3>
                <select
                  value={selectedLecture}
                  onChange={(e) => setSelectedLecture(e.target.value)}
                  className="rounded-xl border border-neutral-200 bg-white px-4 py-2 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">Select Class Session</option>
                  {lectures.map(l => {
                    const mod = modules.find(m => m.id === l.moduleId);
                    return (
                      <option key={l.id} value={l.id}>
                        {mod?.code} - {new Date(l.startTime).toLocaleDateString()}
                      </option>
                    );
                  })}
                </select>
              </div>

              {selectedLecture ? (
                <div className="rounded-2xl bg-white shadow-sm border border-neutral-100 overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-neutral-50 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      <tr>
                        <th className="px-6 py-4">Student Name</th>
                        <th className="px-6 py-4">Email</th>
                        <th className="px-6 py-4 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {students.map((s: any) => {
                        const status = getAttendanceStatus(s.id);
                        return (
                          <tr key={s.id} className="hover:bg-neutral-50 transition-colors">
                            <td className="px-6 py-4 font-medium">{s.name}</td>
                            <td className="px-6 py-4 text-neutral-500">{s.email}</td>
                            <td className="px-6 py-4">
                              <div className="flex justify-center gap-2">
                                <button
                                  onClick={() => markAttendance(s.id, "present")}
                                  className={`flex h-9 w-9 items-center justify-center rounded-lg transition-all ${
                                    status === "present" ? "bg-emerald-500 text-white" : "bg-neutral-100 text-neutral-400 hover:bg-emerald-50 hover:text-emerald-500"
                                  }`}
                                >
                                  <Check size={18} />
                                </button>
                                <button
                                  onClick={() => markAttendance(s.id, "late")}
                                  className={`flex h-9 w-9 items-center justify-center rounded-lg transition-all ${
                                    status === "late" ? "bg-amber-500 text-white" : "bg-neutral-100 text-neutral-400 hover:bg-amber-50 hover:text-amber-500"
                                  }`}
                                >
                                  <Clock size={18} />
                                </button>
                                <button
                                  onClick={() => markAttendance(s.id, "absent")}
                                  className={`flex h-9 w-9 items-center justify-center rounded-lg transition-all ${
                                    status === "absent" ? "bg-rose-500 text-white" : "bg-neutral-100 text-neutral-400 hover:bg-rose-50 hover:text-rose-500"
                                  }`}
                                >
                                  <X size={18} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-neutral-400">
                  <AlertCircle size={48} className="mb-4 opacity-20" />
                  <p className="text-lg font-medium">Please select a lecture to start marking attendance</p>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === "notifications" && (
            <motion.div
              key="notifications"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {notifications.length > 0 ? (
                <div className="grid grid-cols-1 gap-4">
                  {notifications.map((n: any) => (
                    <div key={n.id} className="rounded-2xl bg-white p-6 shadow-sm border border-neutral-100">
                      <div className="flex items-start justify-between">
                        <div className="flex gap-4">
                          <div className={`mt-1 flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${
                            n.type === "warning" ? "bg-amber-100 text-amber-600" : 
                            n.type === "success" ? "bg-emerald-100 text-emerald-600" : 
                            "bg-indigo-100 text-indigo-600"
                          }`}>
                            <Bell size={20} />
                          </div>
                          <div>
                            <h4 className="text-lg font-bold text-neutral-900">{n.title}</h4>
                            <p className="mt-1 text-neutral-600">{n.message}</p>
                            <div className="mt-4 flex items-center gap-4 text-xs font-medium text-neutral-400">
                              <span className="flex items-center gap-1">
                                <User size={12} />
                                {n.author}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock size={12} />
                                {new Date(n.timestamp).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className={`rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${
                          n.type === "warning" ? "bg-amber-50 text-amber-600" : 
                          n.type === "success" ? "bg-emerald-50 text-emerald-600" : 
                          "bg-indigo-50 text-indigo-600"
                        }`}>
                          {n.type}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-neutral-400">
                  <Bell size={48} className="mb-4 opacity-20" />
                  <p className="text-lg font-medium">No notifications yet</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  </div>
);
}

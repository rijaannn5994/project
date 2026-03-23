import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { motion, AnimatePresence } from "motion/react";
import { 
  Calendar, User, LogOut, Clock, MapPin, 
  Bell, GraduationCap, CheckCircle, XCircle, AlertCircle, BookOpen, Menu, X
} from "lucide-react";

export default function Student({ addAlert }: { addAlert: (type: "success" | "error", message: string) => void }) {
  const [activeTab, setActiveTab] = useState("timetable");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [timetable, setTimetable] = useState<any[]>([]);
  const [modules, setModules] = useState<any[]>([]);
  const [allModules, setAllModules] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showBanner, setShowBanner] = useState(false);
  const [tomorrowCount, setTomorrowCount] = useState(0);
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const fetchData = async () => {
    try {
      const [t, m, a, u, n, am] = await Promise.all([
        api.get("/student/timetable"),
        api.get("/student/modules"),
        api.get("/attendance"),
        api.get("/admin/users"),
        api.get("/notifications"),
        api.get("/admin/modules")
      ]);
      setTimetable(t.data || []);
      setModules(m.data || []);
      setAttendance((a.data || []).filter((rec: any) => rec.studentId === user.id));
      setUsers(u.data || []);
      setNotifications(n.data || []);
      setAllModules(am.data || []);

      // Check for tomorrow's lectures
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toISOString().split('T')[0];
      const count = (t.data || []).filter((l: any) => l.startTime.startsWith(tomorrowStr)).length;
      if (count > 0) {
        setTomorrowCount(count);
        setShowBanner(true);
      }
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

  const getStats = () => {
    return {
      present: attendance.filter(a => a.status === "present").length,
      late: attendance.filter(a => a.status === "late").length,
      absent: attendance.filter(a => a.status === "absent").length,
    };
  };

  const handleEnroll = async (moduleId: string) => {
    try {
      await api.post("/student/enroll", { moduleId });
      addAlert("success", "Successfully enrolled in module!");
      fetchData();
    } catch (error: any) {
      addAlert("error", error.response?.data?.message || "Enrollment failed.");
    }
  };

  const stats = getStats();

  return (
    <div className="flex min-h-screen bg-neutral-50">
      {/* Mobile Overlay */}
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
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform border-r border-neutral-200 bg-white p-6 shadow-sm transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-100">
              <GraduationCap size={20} />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-neutral-900">Student Portal</h2>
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
            onClick={() => { setActiveTab("timetable"); setIsSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "timetable" ? "bg-indigo-50 text-indigo-600" : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            <Calendar size={18} />
            My Timetable
          </button>
          <button
            onClick={() => { setActiveTab("profile"); setIsSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "profile" ? "bg-indigo-50 text-indigo-600" : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            <User size={18} />
            Attendance Profile
          </button>
          <button
            onClick={() => { setActiveTab("enrollment"); setIsSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "enrollment" ? "bg-indigo-50 text-indigo-600" : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            <BookOpen size={18} />
            Module Enrollment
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
      <main className="flex-1 lg:pl-0">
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
                {activeTab === "timetable" ? "My Timetable" : activeTab === "profile" ? "Attendance Profile" : activeTab === "enrollment" ? "Module Enrollment" : "System Notifications"}
              </h1>
              <p className="text-neutral-500">
                {activeTab === "timetable" ? "View your upcoming lectures and schedule" : activeTab === "profile" ? "Track your presence across all modules" : activeTab === "enrollment" ? "Manage your course enrollments" : "Important updates from the administration"}
              </p>
            </div>
          </div>
          {/* Smart Notification Banner */}
          <AnimatePresence>
            {showBanner && (
              <motion.div
                initial={{ opacity: 0, y: -50 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -50 }}
                className="mb-8 flex items-center justify-between rounded-2xl bg-amber-500 p-4 text-white shadow-lg shadow-amber-100"
              >
              <div className="flex items-center gap-3">
                <Bell size={20} className="animate-bounce" />
                <p className="text-sm font-bold">
                  🔔 Lecture Reminder: You have {tomorrowCount} lecture(s) scheduled for tomorrow. Don't forget to check in!
                </p>
              </div>
              <button onClick={() => setShowBanner(false)} className="rounded-lg bg-white/20 p-1 hover:bg-white/30">
                <XCircle size={18} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {activeTab === "timetable" && (
            <motion.div
              key="timetable"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <div className="flex flex-col gap-4">
                <h3 className="text-2xl font-bold text-neutral-900">My Timetable</h3>
                <div className="flex flex-wrap gap-2">
                  {modules.map(m => (
                    <span key={m.id} className="rounded-full bg-indigo-100 px-4 py-1.5 text-xs font-bold text-indigo-600">
                      {m.code}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                {timetable.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()).map((l: any) => {
                  const mod = modules.find(m => m.id === l.moduleId);
                  const staff = users.find(u => u.id === l.staffId);
                  const isToday = new Date(l.startTime).toDateString() === new Date().toDateString();
                  
                  return (
                    <div key={l.id} className={`flex items-center justify-between rounded-2xl bg-white p-6 shadow-sm border transition-all hover:shadow-md ${
                      isToday ? "border-indigo-200 ring-4 ring-indigo-50" : "border-neutral-100"
                    }`}>
                      <div className="flex items-center gap-6">
                        <div className={`flex h-14 w-14 flex-col items-center justify-center rounded-2xl shadow-sm ${
                          isToday ? "bg-indigo-600 text-white" : "bg-neutral-50 text-neutral-500"
                        }`}>
                          <span className="text-[10px] font-bold uppercase tracking-tighter">
                            {new Date(l.startTime).toLocaleDateString([], { weekday: 'short' })}
                          </span>
                          <span className="text-xl font-black leading-none">{new Date(l.startTime).getDate()}</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-lg font-bold text-neutral-900">{mod?.code} - {mod?.name}</h4>
                            {isToday && <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-600">TODAY</span>}
                          </div>
                          <div className="mt-1 flex items-center gap-4 text-sm text-neutral-500">
                            <div className="flex items-center gap-1.5">
                              <div className="h-5 w-5 rounded-full bg-neutral-100 flex items-center justify-center">
                                <User size={12} />
                              </div>
                              <span className="font-medium">Prof. {staff?.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <div className="h-5 w-5 rounded-full bg-neutral-100 flex items-center justify-center">
                                <MapPin size={12} />
                              </div>
                              <span className="font-medium">Room {l.room}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-2 text-sm font-black text-indigo-600">
                          <Clock size={16} />
                          <span>
                            {new Date(l.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - 
                            {new Date(l.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                          {new Date(l.startTime).toLocaleDateString([], { month: 'long' })}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {activeTab === "profile" && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-10"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-4">
                  <h3 className="text-3xl font-black text-neutral-900">Welcome, {user.name}!</h3>
                  {user.studentId && (
                    <span className="rounded-lg bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-600">
                      ID: {user.studentId}
                    </span>
                  )}
                </div>
                <p className="text-neutral-500">Here's your attendance performance for this semester.</p>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                <div className="rounded-2xl bg-emerald-500 p-8 text-white shadow-lg shadow-emerald-100">
                  <div className="flex items-center justify-between opacity-80">
                    <p className="text-sm font-bold uppercase tracking-wider">Present</p>
                    <CheckCircle size={20} />
                  </div>
                  <h4 className="mt-2 text-5xl font-black">{stats.present}</h4>
                </div>
                <div className="rounded-2xl bg-amber-500 p-8 text-white shadow-lg shadow-amber-100">
                  <div className="flex items-center justify-between opacity-80">
                    <p className="text-sm font-bold uppercase tracking-wider">Late</p>
                    <Clock size={20} />
                  </div>
                  <h4 className="mt-2 text-5xl font-black">{stats.late}</h4>
                </div>
                <div className="rounded-2xl bg-rose-500 p-8 text-white shadow-lg shadow-rose-100">
                  <div className="flex items-center justify-between opacity-80">
                    <p className="text-sm font-bold uppercase tracking-wider">Absent</p>
                    <XCircle size={20} />
                  </div>
                  <h4 className="mt-2 text-5xl font-black">{stats.absent}</h4>
                </div>
              </div>

              <div className="rounded-2xl bg-white p-8 shadow-sm border border-neutral-100">
                <h4 className="mb-6 text-lg font-bold text-neutral-900">Recent Activity</h4>
                <div className="space-y-4">
                  {attendance.slice(-5).reverse().map((a: any, i: number) => {
                    const lecture = timetable.find(t => t.id === a.lectureId);
                    const mod = modules.find(m => m.id === lecture?.moduleId);
                    return (
                      <div key={i} className="flex items-center justify-between border-b border-neutral-50 pb-4 last:border-0 last:pb-0">
                        <div className="flex items-center gap-4">
                          <div className={`h-2 w-2 rounded-full ${
                            a.status === "present" ? "bg-emerald-500" : a.status === "late" ? "bg-amber-500" : "bg-rose-500"
                          }`} />
                          <div>
                            <p className="text-sm font-bold text-neutral-900">{mod?.name || "Unknown Module"}</p>
                            <p className="text-xs text-neutral-400">{new Date(a.timestamp).toLocaleString()}</p>
                          </div>
                        </div>
                        <span className={`text-xs font-bold uppercase tracking-wider ${
                          a.status === "present" ? "text-emerald-500" : a.status === "late" ? "text-amber-500" : "text-rose-500"
                        }`}>
                          {a.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "enrollment" && (
            <motion.div
              key="enrollment"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <div className="flex flex-col gap-2">
                <h3 className="text-2xl font-bold text-neutral-900">Module Enrollment</h3>
                <p className="text-neutral-500">Browse and enroll in available modules for your course.</p>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {allModules.map((m: any) => {
                  const isEnrolled = modules.some(em => em.id === m.id);
                  return (
                    <div key={m.id} className="rounded-2xl bg-white p-6 shadow-sm border border-neutral-100 flex flex-col justify-between">
                      <div>
                        <div className="mb-4 flex items-center justify-between">
                          <span className="rounded-lg bg-indigo-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                            {m.code}
                          </span>
                        </div>
                        <h4 className="text-lg font-bold text-neutral-900">{m.name}</h4>
                      </div>
                      <div className="mt-6">
                        {isEnrolled ? (
                          <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm">
                            <CheckCircle size={16} />
                            Enrolled
                          </div>
                        ) : (
                          <button
                            onClick={() => handleEnroll(m.id)}
                            className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all"
                          >
                            Enroll Now
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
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

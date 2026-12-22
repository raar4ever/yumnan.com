"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { 
  ShieldCheck, 
  RefreshCw, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Calendar, 
  FileCheck, 
  Users, 
  Edit3,
  X,
  Vote,
  Printer,
  QrCode,
  FileText,
  CheckCircle,
  Plus,
  Play,
  PenTool,
  ThumbsUp,
  ThumbsDown,
  Minus,
  Lock,
  Trash2
} from "lucide-react";

interface StandardItem {
  id: number;
  standard_code: string;
  standard_name: string;
  dimension: string;
  target_score: number;
  achieved_score: number;
  status: string;
  due_date: string | null;
  evidence_path: string | null;
}

interface MeetingResolution {
  id: number;
  resolution_number: string;
  title: string;
  description: string;
  voting_type: string;
  votes_for: number;
  votes_against: number;
  abstentions: number;
  status: string;
}

interface MeetingAttendee {
  id: number;
  user?: {
    id: number;
    name: string;
    email: string;
  };
  attendance_status: string;
  signed_digitally: boolean;
  signed_at: string | null;
}

interface GovernanceMeetingItem {
  id: number;
  meeting_number: string;
  meeting_type: string;
  meeting_title: string;
  meeting_date: string;
  start_time: string | null;
  location: string;
  quorum_required: number;
  quorum_achieved: boolean;
  status: string;
  minutes_text: string | null;
  is_locked?: boolean;
  resolutions: MeetingResolution[];
  attendees: MeetingAttendee[];
}

interface GeneralAssemblyMemberItem {
  id: number;
  member_code: string;
  full_name: string;
  national_id: string;
  membership_type: "founding" | "active" | "associate" | "honorary";
  annual_fee: number;
  fee_status: "paid" | "due" | "exempt";
  voting_eligible: boolean;
  join_date: string;
  fee_paid_date: string | null;
  phone: string | null;
  email: string | null;
  status: string;
}

interface CouncilUserItem {
  id: number;
  name: string;
  email: string;
  user_type: string;
  national_id?: string;
}

export function GovernanceView() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"compliance" | "meetings" | "memberships">("compliance");
  const [standards, setStandards] = useState<StandardItem[]>([]);
  const [meetings, setMeetings] = useState<GovernanceMeetingItem[]>([]);
  const [members, setMembers] = useState<GeneralAssemblyMemberItem[]>([]);
  const [councilUsers, setCouncilUsers] = useState<CouncilUserItem[]>([]);
  const [memberMetrics, setMemberMetrics] = useState({
    total_members: 0,
    eligible_voters: 0,
    fees_paid_count: 0,
    total_fees_collected: 0,
  });
  const [overallScore, setOverallScore] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Update Standard Modal State
  const [selectedStandard, setSelectedStandard] = useState<StandardItem | null>(null);
  const [submittingStandard, setSubmittingStandard] = useState(false);
  const [standardForm, setStandardForm] = useState({
    status: "fully_compliant",
    achieved_score: 100,
    evidence_path: "",
  });

  // Certified Board Meeting Minutes Modal State
  const [selectedMeetingForMinutes, setSelectedMeetingForMinutes] = useState<GovernanceMeetingItem | null>(null);
  const [showMinutesModal, setShowMinutesModal] = useState(false);

  // New Member Modal State
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [submittingMember, setSubmittingMember] = useState(false);
  const [memberForm, setMemberForm] = useState({
    member_code: `GAM-${Math.floor(100 + Math.random() * 900)}`,
    full_name: "",
    national_id: "",
    membership_type: "active",
    annual_fee: 500,
    fee_status: "paid",
    join_date: new Date().toISOString().split("T")[0],
    phone: "+9665",
    email: "",
  });

  // Edit Member Modal State
  const [editingMember, setEditingMember] = useState<GeneralAssemblyMemberItem | null>(null);
  const [submittingEditMember, setSubmittingEditMember] = useState(false);
  const [editMemberForm, setEditMemberForm] = useState({
    full_name: "",
    national_id: "",
    membership_type: "active" as "founding" | "active" | "associate" | "honorary",
    annual_fee: 500,
    fee_status: "paid" as "paid" | "due" | "exempt",
    phone: "",
    email: "",
    status: "active" as "active" | "suspended" | "resigned",
  });

  // Schedule Meeting Modal State
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [submittingMeeting, setSubmittingMeeting] = useState(false);
  const [meetingForm, setMeetingForm] = useState({
    meeting_type: "board",
    meeting_title: "",
    meeting_number: "",
    meeting_date: new Date().toISOString().split("T")[0],
    start_time: "18:00",
    location: "القاعة الرئيسية للمجلس وميدانياً وعبر Zoom",
    quorum_required: 51,
    minutes_text: "",
    resolutions: [
      { title: "اعتماد الموازنة التشغيلية والخطة التنموية", description: "الموافقة على بنود الموازنة التقديرية وتفويض الرئيس التنفيذي بالصرف وفق اللائحة المالية.", voting_type: "majority" }
    ],
    attendee_ids: [] as number[],
  });

  // Add Resolution Modal State
  const [isAddResolutionOpen, setIsAddResolutionOpen] = useState(false);
  const [selectedMeetingIdForResolution, setSelectedMeetingIdForResolution] = useState<number | null>(null);
  const [submittingResolution, setSubmittingResolution] = useState(false);
  const [resolutionForm, setResolutionForm] = useState({
    title: "",
    description: "",
    voting_type: "majority",
  });

  // Action Loading States
  const [votingResolutionId, setVotingResolutionId] = useState<number | null>(null);
  const [signingMeetingId, setSigningMeetingId] = useState<number | null>(null);

  const fetchGovernanceData = async () => {
    setLoading(true);
    try {
      const [compRes, meetRes, membRes, usersRes] = await Promise.all([
        apiRequest("/tenant/compliance-tracker"),
        apiRequest("/tenant/meetings"),
        apiRequest("/tenant/memberships"),
        apiRequest("/tenant/governance/members"),
      ]);
      if (compRes.success) {
        setStandards(compRes.data);
        setOverallScore(compRes.overall_score);
      }
      if (meetRes.success) {
        setMeetings(meetRes.data);
      }
      if (membRes.success && membRes.data) {
        setMembers(membRes.data.members || []);
        setMemberMetrics(membRes.data.metrics || {
          total_members: 0,
          eligible_voters: 0,
          fees_paid_count: 0,
          total_fees_collected: 0,
        });
      }
      if (usersRes?.success && Array.isArray(usersRes.data)) {
        setCouncilUsers(usersRes.data);
      }
    } catch (e) {
      console.error("Failed to load governance data", e);
    } finally {
      setLoading(false);
    }
  };

  const handleScheduleMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingMeeting(true);
    try {
      const res = await apiRequest("/tenant/meetings", {
        method: "POST",
        body: JSON.stringify(meetingForm),
      });
      if (res.success) {
        setIsScheduleModalOpen(false);
        setMeetingForm({
          meeting_type: "board",
          meeting_title: "",
          meeting_number: "",
          meeting_date: new Date().toISOString().split("T")[0],
          start_time: "18:00",
          location: "القاعة الرئيسية للمجلس وميدانياً وعبر Zoom",
          quorum_required: 51,
          minutes_text: "",
          resolutions: [
            { title: "اعتماد الموازنة التشغيلية والخطة التنموية", description: "الموافقة على بنود الموازنة التقديرية وتفويض الرئيس التنفيذي بالصرف وفق اللائحة المالية.", voting_type: "majority" }
          ],
          attendee_ids: [],
        });
        await fetchGovernanceData();
      }
    } catch (err) {
      console.error("Failed to schedule meeting:", err);
    } finally {
      setSubmittingMeeting(false);
    }
  };

  const handleVoteResolution = async (resolutionId: number, vote: "for" | "against" | "abstain") => {
    setVotingResolutionId(resolutionId);
    try {
      const res = await apiRequest(`/tenant/meetings/resolutions/${resolutionId}/vote`, {
        method: "POST",
        body: JSON.stringify({ vote }),
      });
      if (res.success) {
        await fetchGovernanceData();
      }
    } catch (err) {
      console.error("Failed to vote on resolution:", err);
    } finally {
      setVotingResolutionId(null);
    }
  };

  const handleSignMeeting = async (meetingId: number) => {
    setSigningMeetingId(meetingId);
    try {
      const res = await apiRequest(`/tenant/meetings/${meetingId}/sign`, {
        method: "POST",
      });
      if (res.success) {
        await fetchGovernanceData();
      }
    } catch (err) {
      console.error("Failed to digitally sign meeting:", err);
    } finally {
      setSigningMeetingId(null);
    }
  };

  const handleUpdateMeetingStatus = async (meetingId: number, status: string) => {
    try {
      const res = await apiRequest(`/tenant/meetings/${meetingId}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      if (res.success) {
        await fetchGovernanceData();
      }
    } catch (err) {
      console.error("Failed to update meeting status:", err);
    }
  };

  const handleAddResolutionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMeetingIdForResolution) return;
    setSubmittingResolution(true);
    try {
      const res = await apiRequest(`/tenant/meetings/${selectedMeetingIdForResolution}/resolutions`, {
        method: "POST",
        body: JSON.stringify(resolutionForm),
      });
      if (res.success) {
        setIsAddResolutionOpen(false);
        setResolutionForm({ title: "", description: "", voting_type: "majority" });
        await fetchGovernanceData();
      }
    } catch (err) {
      console.error("Failed to add resolution:", err);
    } finally {
      setSubmittingResolution(false);
    }
  };

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingMember(true);
      await apiRequest("/tenant/memberships", {
        method: "POST",
        body: JSON.stringify(memberForm),
      });
      setIsMemberModalOpen(false);
      setMemberForm({
        member_code: `GAM-${Math.floor(100 + Math.random() * 900)}`,
        full_name: "",
        national_id: "",
        membership_type: "active",
        annual_fee: 500,
        fee_status: "paid",
        join_date: new Date().toISOString().split("T")[0],
        phone: "+9665",
        email: "",
      });
      await fetchGovernanceData();
    } catch (err) {
      console.error("Failed to add member:", err);
    } finally {
      setSubmittingMember(false);
    }
  };

  const handleUpdateFeeStatus = async (id: number, status: string) => {
    try {
      await apiRequest(`/tenant/memberships/${id}/fee-status`, {
        method: "POST",
        body: JSON.stringify({ fee_status: status }),
      });
      await fetchGovernanceData();
    } catch (err) {
      console.error("Failed to update fee status:", err);
    }
  };

  const handleOpenEditMember = (member: GeneralAssemblyMemberItem) => {
    setEditingMember(member);
    setEditMemberForm({
      full_name: member.full_name,
      national_id: member.national_id,
      membership_type: member.membership_type || "active",
      annual_fee: Number(member.annual_fee) || 0,
      fee_status: member.fee_status || "paid",
      phone: member.phone || "",
      email: member.email || "",
      status: (member.status as any) || "active",
    });
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    try {
      setSubmittingEditMember(true);
      await apiRequest(`/tenant/memberships/${editingMember.id}`, {
        method: "PUT",
        body: JSON.stringify(editMemberForm),
      });
      setEditingMember(null);
      await fetchGovernanceData();
    } catch (err) {
      console.error("Failed to update member:", err);
    } finally {
      setSubmittingEditMember(false);
    }
  };

  useEffect(() => {
    fetchGovernanceData();
  }, []);

  const handleOpenUpdateModal = (st: StandardItem) => {
    setSelectedStandard(st);
    setStandardForm({
      status: st.status,
      achieved_score: st.achieved_score,
      evidence_path: st.evidence_path || "",
    });
  };

  const handleUpdateStandard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStandard) return;
    setSubmittingStandard(true);
    try {
      const res = await apiRequest(`/tenant/compliance-tracker/${selectedStandard.id}`, {
        method: "POST",
        body: JSON.stringify(standardForm),
      });
      if (res.success) {
        setSelectedStandard(null);
        await fetchGovernanceData();
      }
    } catch (e) {
      console.error("Failed to update standard", e);
    } finally {
      setSubmittingStandard(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Main Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200/70">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900">
            {t("governance.title")}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">{t("governance.subtitle")}</p>
        </div>
        <button
          onClick={fetchGovernanceData}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 shadow-2xs transition-colors cursor-pointer w-fit"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-zinc-500 ${loading ? "animate-spin" : ""}`} />
          <span>{t("common.refresh")}</span>
        </button>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex items-center gap-1.5 p-1 bg-zinc-100/80 rounded-xl w-fit border border-zinc-200/60">
        <button
          onClick={() => setActiveTab("compliance")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "compliance"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>{t("governance.tab_compliance")}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-zinc-100 text-zinc-600 font-mono">
            {standards.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab("meetings")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "meetings"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <Calendar className="w-3.5 h-3.5 text-cyan-600" />
          <span>{t("governance.tab_meetings")}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-cyan-50 text-cyan-700 font-mono">
            {meetings.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab("memberships")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "memberships"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <Users className="w-3.5 h-3.5 text-purple-600" />
          <span>{t("memberships.tab_members")}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-purple-50 text-purple-700 font-mono">
            {members.length}
          </span>
        </button>
      </div>

      {/* TAB 1: NCNP Compliance Matrix */}
      {activeTab === "compliance" && (
        <div className="space-y-6">
          {/* Readiness Gauge Banner */}
          <div className="surface-card p-5 bg-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-700 shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-zinc-900">{t("governance.overall_score")}</h2>
                <p className="text-xs text-zinc-500 mt-0.5">{t("governance.ncnp_standards_desc")}</p>
              </div>
            </div>

            <div className="flex items-baseline gap-2 bg-zinc-50 px-4 py-2 rounded-lg border border-zinc-200">
              <span className="text-2xl font-bold font-mono tracking-tight text-emerald-700">
                {overallScore}%
              </span>
              <span className="text-xs text-zinc-400 font-mono">/ 100%</span>
            </div>
          </div>

          {/* Standards Table */}
          <div className="surface-card bg-white overflow-hidden space-y-4 p-5">
            <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900">{t("governance.tab_compliance")}</h3>
              <span className="text-xs font-mono text-zinc-400">
                {standards.length} {t("governance.standards_count")}
              </span>
            </div>

            <div className="overflow-x-auto border border-zinc-100 rounded-xl">
              <table className="w-full text-start text-xs border-collapse">
                <thead>
                  <tr className="bg-zinc-50/80 text-[11px] font-semibold text-zinc-500 border-b border-zinc-200">
                    <th className="px-4 py-2.5 text-start">{t("governance.standard_code")}</th>
                    <th className="px-4 py-2.5 text-start">{t("governance.standard_name")}</th>
                    <th className="px-4 py-2.5 text-start">{t("governance.dimension")}</th>
                    <th className="px-4 py-2.5 text-center">{t("governance.achieved")}</th>
                    <th className="px-4 py-2.5 text-center">{t("common.status")}</th>
                    <th className="px-4 py-2.5 text-end">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-zinc-400">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
                        {t("common.loading")}
                      </td>
                    </tr>
                  ) : standards.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-zinc-400">
                        {t("common.empty_state")}
                      </td>
                    </tr>
                  ) : (
                    standards.map((st) => (
                      <tr key={st.id} className="hover:bg-zinc-50/60 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-zinc-800">
                          {st.standard_code}
                        </td>
                        <td className="px-4 py-3 font-semibold text-zinc-900">
                          {st.standard_name}
                        </td>
                        <td className="px-4 py-3 text-zinc-500">
                          {t(`governance.dimension_${st.dimension}`) || st.dimension}
                        </td>
                        <td className="px-4 py-3 text-center font-mono font-bold text-emerald-600">
                          {st.achieved_score}%
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              st.status === "fully_compliant"
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                : st.status === "partially_compliant"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-zinc-100 text-zinc-700 border border-zinc-200"
                            }`}
                          >
                            {t(`governance.status_${st.status}`) || st.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end">
                          <button
                            onClick={() => handleOpenUpdateModal(st)}
                            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
                            title={t("governance.update_standard")}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Board Meetings & Official Resolutions */}
      {activeTab === "meetings" && (
        <div className="surface-card bg-white p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">{t("governance.tab_meetings")}</h2>
              <p className="text-xs text-zinc-500 mt-0.5">{t("governance.resolutions")}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-zinc-400 me-2">
                {meetings.length} {t("governance.meeting_no")}
              </span>
              <button
                onClick={() => setIsScheduleModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold shadow-xs cursor-pointer transition"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t("governance.schedule_meeting")}</span>
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {meetings.length === 0 ? (
              <div className="py-12 text-center text-zinc-400 text-xs">
                {t("common.empty_state")}
              </div>
            ) : (
              meetings.map((meeting) => (
                <div
                  key={meeting.id}
                  className="p-5 rounded-xl border border-zinc-200/80 bg-zinc-50/40 hover:bg-white hover:border-zinc-300 transition-all space-y-4 shadow-2xs"
                >
                  {/* Meeting Header */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-zinc-200/60">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md font-mono text-xs font-bold bg-zinc-900 text-white">
                          {meeting.meeting_number}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200/70">
                          {t(`governance.type_${meeting.meeting_type}`) || meeting.meeting_type}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            meeting.quorum_achieved
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          {meeting.quorum_achieved
                            ? t("governance.quorum_achieved")
                            : t("governance.quorum_failed")}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            meeting.status === "in_progress"
                              ? "bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1"
                              : meeting.status === "completed"
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : "bg-zinc-100 text-zinc-700 border border-zinc-200"
                          }`}
                        >
                          {meeting.status === "in_progress" && (
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                          )}
                          {t(`governance.status_${meeting.status}`) || meeting.status}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-zinc-900">{meeting.meeting_title}</h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="text-xs text-zinc-500 space-y-0.5 text-start lg:text-end font-mono me-2">
                        <div>
                          {t("governance.meeting_date")}: <span className="text-zinc-800 font-semibold">{meeting.meeting_date}</span> {meeting.start_time ? `(${meeting.start_time})` : ""}
                        </div>
                        <div className="text-zinc-400 text-[11px]">
                          {t("governance.location")}: {meeting.location}
                        </div>
                      </div>

                      {/* Interactive Session Controls */}
                      {meeting.status === "scheduled" && (
                        <button
                          onClick={() => handleUpdateMeetingStatus(meeting.id, "in_progress")}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>{t("governance.start_session")}</span>
                        </button>
                      )}

                      {meeting.status === "in_progress" && (
                        <>
                          <button
                            onClick={() => {
                              setSelectedMeetingIdForResolution(meeting.id);
                              setIsAddResolutionOpen(true);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-semibold transition cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{t("governance.add_agenda_item")}</span>
                          </button>
                          <button
                            onClick={() => handleSignMeeting(meeting.id)}
                            disabled={signingMeetingId === meeting.id}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
                          >
                            <PenTool className="w-3 h-3" />
                            <span>{signingMeetingId === meeting.id ? t("common.loading") : t("governance.sign_digitally_action")}</span>
                          </button>
                          <button
                            onClick={() => handleUpdateMeetingStatus(meeting.id, "completed")}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
                          >
                            <Lock className="w-3 h-3 text-emerald-400" />
                            <span>{t("governance.complete_session")}</span>
                          </button>
                        </>
                      )}

                      <button
                        onClick={() => {
                          setSelectedMeetingForMinutes(meeting);
                          setShowMinutesModal(true);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 shadow-2xs transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{t("governance.view_minutes")}</span>
                      </button>
                    </div>
                  </div>

                  {/* Attendees */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-zinc-700">
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{t("governance.attendees")} ({meeting.attendees.length})</span>
                      </div>
                      <span className="text-[11px] font-mono text-zinc-400">
                        {t("governance.quorum")}: %{meeting.quorum_required}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {meeting.attendees.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-700 shadow-2xs"
                        >
                          <span className="font-medium">{att.user?.name || "عضو مجلس"}</span>
                          {att.signed_digitally ? (
                            <span className="flex items-center gap-0.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.2 rounded-full">
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              {t("governance.signed")}
                            </span>
                          ) : (
                            <span className="text-[10px] text-zinc-400">
                              {t("governance.not_signed")}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Resolutions and Interactive Voting */}
                  <div className="space-y-2 pt-2 border-t border-zinc-200/60">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
                        <FileCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{t("governance.resolutions")} ({meeting.resolutions.length})</span>
                      </div>
                      {meeting.status === "in_progress" && (
                        <button
                          onClick={() => {
                            setSelectedMeetingIdForResolution(meeting.id);
                            setIsAddResolutionOpen(true);
                          }}
                          className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{t("governance.add_agenda_item")}</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {meeting.resolutions.map((res) => (
                        <div
                          key={res.id}
                          className="p-3.5 rounded-xl bg-white border border-zinc-200/70 space-y-2 shadow-2xs text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[11px] font-bold text-zinc-800">
                              {res.resolution_number}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              res.status === "approved"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200/60"
                                : res.status === "rejected"
                                ? "bg-rose-50 text-rose-800 border-rose-200/60"
                                : "bg-amber-50 text-amber-800 border-amber-200/60"
                            }`}>
                              {res.status === "approved" ? "معتمد" : res.status === "rejected" ? "مرفوض" : "قيد التصويت"}
                            </span>
                          </div>
                          <h4 className="font-bold text-zinc-900">{res.title}</h4>
                          <p className="text-[11px] text-zinc-500 leading-relaxed">
                            {res.description}
                          </p>

                          {/* Voting Tally & Interactive Voting Buttons */}
                          <div className="pt-2 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-3 text-[10px] font-mono text-zinc-500">
                              <span className="text-emerald-700 font-bold">
                                {t("governance.votes_for")}: {res.votes_for}
                              </span>
                              <span className="text-rose-700">
                                {t("governance.votes_against")}: {res.votes_against}
                              </span>
                              <span>
                                {t("governance.votes_abstain")}: {res.abstentions}
                              </span>
                            </div>

                            {meeting.status === "in_progress" && (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => handleVoteResolution(res.id, "for")}
                                  disabled={votingResolutionId === res.id}
                                  title={t("governance.vote_for_action")}
                                  className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/70 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
                                >
                                  <ThumbsUp className="w-2.5 h-2.5" />
                                  <span>{t("governance.vote_for_action")}</span>
                                </button>
                                <button
                                  onClick={() => handleVoteResolution(res.id, "against")}
                                  disabled={votingResolutionId === res.id}
                                  title={t("governance.vote_against_action")}
                                  className="px-2 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200/70 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
                                >
                                  <ThumbsDown className="w-2.5 h-2.5" />
                                  <span>{t("governance.vote_against_action")}</span>
                                </button>
                                <button
                                  onClick={() => handleVoteResolution(res.id, "abstain")}
                                  disabled={votingResolutionId === res.id}
                                  title={t("governance.vote_abstain_action")}
                                  className="px-1.5 py-1 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-[10px] font-medium flex items-center gap-0.5 cursor-pointer transition disabled:opacity-50"
                                >
                                  <Minus className="w-2.5 h-2.5" />
                                  <span>{t("governance.vote_abstain_action")}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: General Assembly Members */}
      {activeTab === "memberships" && (
        <div className="space-y-6">
          {/* Members KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="surface-card p-4 bg-white flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200/80 flex items-center justify-center text-purple-700 shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-zinc-500 font-medium">{t("memberships.metric_total_members")}</div>
                <div className="text-xl font-bold font-mono text-zinc-900 mt-0.5">{memberMetrics.total_members}</div>
              </div>
            </div>

            <div className="surface-card p-4 bg-white flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-700 shrink-0">
                <Vote className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-zinc-500 font-medium">{t("memberships.metric_eligible_voters")}</div>
                <div className="text-xl font-bold font-mono text-emerald-700 mt-0.5">{memberMetrics.eligible_voters}</div>
              </div>
            </div>

            <div className="surface-card p-4 bg-white flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center text-blue-700 shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-zinc-500 font-medium">{t("memberships.metric_fees_paid")}</div>
                <div className="text-xl font-bold font-mono text-zinc-900 mt-0.5">{memberMetrics.fees_paid_count}</div>
              </div>
            </div>

            <div className="surface-card p-4 bg-white flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-700 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-zinc-500 font-medium">{t("memberships.metric_total_fees")}</div>
                <div className="text-xl font-bold font-mono text-zinc-900 mt-0.5">
                  {Number(memberMetrics.total_fees_collected).toLocaleString()}{" "}
                  <span className="text-[10px] text-zinc-400 font-sans">{t("common.sar")}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Members Table */}
          <div className="surface-card bg-white overflow-hidden space-y-4 p-5">
            <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">{t("memberships.title")}</h3>
                <p className="text-xs text-zinc-500 mt-0.5">{t("memberships.subtitle")}</p>
              </div>
              <button
                onClick={() => setIsMemberModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold shadow-xs cursor-pointer transition"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{t("memberships.add_member")}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-zinc-200/80 text-zinc-500 font-medium bg-zinc-50/50">
                    <th className="py-2.5 px-3 text-start">{t("memberships.member_code")}</th>
                    <th className="py-2.5 px-3 text-start">{t("memberships.full_name")}</th>
                    <th className="py-2.5 px-3 text-start">{t("memberships.membership_type")}</th>
                    <th className="py-2.5 px-3 text-start">{t("memberships.annual_fee")}</th>
                    <th className="py-2.5 px-3 text-start">{t("memberships.fee_status")}</th>
                    <th className="py-2.5 px-3 text-start">{t("memberships.voting_eligibility")}</th>
                    <th className="py-2.5 px-3 text-start">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {members.map((m) => (
                    <tr key={m.id} className="hover:bg-zinc-50/60 transition">
                      <td className="py-3 px-3 font-mono text-zinc-600 font-semibold">{m.member_code}</td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-zinc-900">{m.full_name}</div>
                        <div className="text-[10px] text-zinc-400 font-mono">{m.national_id}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-100 text-zinc-800 border border-zinc-200">
                          {t(`memberships.type_${m.membership_type}`)}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-zinc-700">
                        {Number(m.annual_fee).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          m.fee_status === "paid"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200/60"
                            : m.fee_status === "due"
                            ? "bg-rose-50 text-rose-800 border-rose-200/60"
                            : "bg-zinc-100 text-zinc-600 border-zinc-200"
                        }`}>
                          {t(`memberships.fee_${m.fee_status}`)}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {m.voting_eligible ? (
                          <span className="flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t("memberships.eligible")}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-zinc-400 text-[11px]">
                            <X className="w-3.5 h-3.5" />
                            {t("memberships.not_eligible")}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditMember(m)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-700 shadow-2xs transition-colors cursor-pointer"
                            title={t("common.edit") || "تعديل"}
                          >
                            <Edit3 className="w-3.5 h-3.5 text-zinc-500" />
                            <span>{t("common.edit") || "تعديل"}</span>
                          </button>
                          {m.fee_status === "due" && (
                            <button
                              onClick={() => handleUpdateFeeStatus(m.id, "paid")}
                              className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-medium border border-emerald-200 transition cursor-pointer"
                            >
                              {t("memberships.mark_paid")}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Register New Member */}
      {isMemberModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-lg w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-600" />
                {t("memberships.add_member")}
              </h3>
              <button
                onClick={() => setIsMemberModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateMember} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.member_code")}</label>
                  <input
                    type="text"
                    required
                    value={memberForm.member_code}
                    onChange={(e) => setMemberForm({ ...memberForm, member_code: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.full_name")}</label>
                  <input
                    type="text"
                    required
                    value={memberForm.full_name}
                    onChange={(e) => setMemberForm({ ...memberForm, full_name: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.national_id")}</label>
                  <input
                    type="text"
                    required
                    value={memberForm.national_id}
                    onChange={(e) => setMemberForm({ ...memberForm, national_id: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.membership_type")}</label>
                  <select
                    value={memberForm.membership_type}
                    onChange={(e) => setMemberForm({ ...memberForm, membership_type: e.target.value as any })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:outline-hidden"
                  >
                    <option value="founding">{t("memberships.type_founding")}</option>
                    <option value="active">{t("memberships.type_active")}</option>
                    <option value="associate">{t("memberships.type_associate")}</option>
                    <option value="honorary">{t("memberships.type_honorary")}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.annual_fee")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    min="0"
                    value={memberForm.annual_fee}
                    onChange={(e) => setMemberForm({ ...memberForm, annual_fee: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.fee_status")}</label>
                  <select
                    value={memberForm.fee_status}
                    onChange={(e) => setMemberForm({ ...memberForm, fee_status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:outline-hidden"
                  >
                    <option value="paid">{t("memberships.fee_paid")}</option>
                    <option value="due">{t("memberships.fee_due")}</option>
                    <option value="exempt">{t("memberships.fee_exempt")}</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsMemberModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingMember}
                  className="px-4 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingMember ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit General Assembly Member */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-lg w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-purple-600" />
                <span>تعديل بيانات العضو ({editingMember.member_code})</span>
              </h3>
              <button
                onClick={() => setEditingMember(null)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateMember} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.member_code")}</label>
                  <input
                    type="text"
                    disabled
                    value={editingMember.member_code}
                    className="w-full px-3 py-2 bg-zinc-100 border border-zinc-200 rounded-lg font-mono text-zinc-500 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.full_name")}</label>
                  <input
                    type="text"
                    required
                    value={editMemberForm.full_name}
                    onChange={(e) => setEditMemberForm({ ...editMemberForm, full_name: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.national_id")}</label>
                  <input
                    type="text"
                    required
                    value={editMemberForm.national_id}
                    onChange={(e) => setEditMemberForm({ ...editMemberForm, national_id: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.membership_type")}</label>
                  <select
                    value={editMemberForm.membership_type}
                    onChange={(e) => setEditMemberForm({ ...editMemberForm, membership_type: e.target.value as any })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:outline-hidden"
                  >
                    <option value="founding">{t("memberships.type_founding")}</option>
                    <option value="active">{t("memberships.type_active")}</option>
                    <option value="associate">{t("memberships.type_associate")}</option>
                    <option value="honorary">{t("memberships.type_honorary")}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.phone")}</label>
                  <input
                    type="text"
                    value={editMemberForm.phone}
                    onChange={(e) => setEditMemberForm({ ...editMemberForm, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.email")}</label>
                  <input
                    type="email"
                    value={editMemberForm.email}
                    onChange={(e) => setEditMemberForm({ ...editMemberForm, email: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.annual_fee")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editMemberForm.annual_fee}
                    onChange={(e) => setEditMemberForm({ ...editMemberForm, annual_fee: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("memberships.fee_status")}</label>
                  <select
                    value={editMemberForm.fee_status}
                    onChange={(e) => setEditMemberForm({ ...editMemberForm, fee_status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:outline-hidden"
                  >
                    <option value="paid">{t("memberships.fee_paid")}</option>
                    <option value="due">{t("memberships.fee_due")}</option>
                    <option value="exempt">{t("memberships.fee_exempt")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">{t("common.status")}</label>
                  <select
                    value={editMemberForm.status}
                    onChange={(e) => setEditMemberForm({ ...editMemberForm, status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:outline-hidden"
                  >
                    <option value="active">نشط (Active)</option>
                    <option value="suspended">معلق (Suspended)</option>
                    <option value="resigned">منسحب (Resigned)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingEditMember}
                  className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingEditMember ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Update Compliance Standard Score */}
      {selectedStandard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">
                  {t("governance.update_modal_title")}
                </h3>
                <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {selectedStandard.standard_code} — {selectedStandard.standard_name}
                </p>
              </div>
              <button
                onClick={() => setSelectedStandard(null)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateStandard} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("common.status")}
                </label>
                <select
                  value={standardForm.status}
                  onChange={(e) =>
                    setStandardForm({ ...standardForm, status: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                >
                  <option value="fully_compliant">{t("governance.status_compliant")}</option>
                  <option value="partially_compliant">{t("governance.status_partially")}</option>
                  <option value="non_compliant">{t("governance.status_non_compliant")}</option>
                  <option value="under_review">{t("governance.status_review")}</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("governance.achieved")} (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={standardForm.achieved_score}
                  onChange={(e) =>
                    setStandardForm({
                      ...standardForm,
                      achieved_score: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono font-bold text-zinc-800 focus:bg-white focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("governance.evidence_file")}
                </label>
                <input
                  type="text"
                  value={standardForm.evidence_path}
                  onChange={(e) =>
                    setStandardForm({ ...standardForm, evidence_path: e.target.value })
                  }
                  placeholder="/docs/governance/evidence_2026.pdf"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setSelectedStandard(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingStandard}
                  className="px-4 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingStandard ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Printable Official Certified Board Meeting Minutes */}
      {showMinutesModal && selectedMeetingForMinutes && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 print:p-0 print:border-none print:shadow-none">
            {/* Header / Actions Bar (Hidden on print) */}
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 print:hidden">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-bold text-zinc-900">
                  {t("governance.minutes_title")}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t("governance.print_minutes")}</span>
                </button>
                <button
                  onClick={() => setShowMinutesModal(false)}
                  className="text-zinc-400 hover:text-zinc-600 cursor-pointer p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Official Minutes Document */}
            <div className="border border-zinc-200/90 rounded-2xl p-7 bg-zinc-50/25 space-y-6">
              {/* Document Letterhead */}
              <div className="flex items-start justify-between border-b border-zinc-200 pb-4">
                <div>
                  <h4 className="text-xs font-bold text-zinc-800">المملكة العربية السعودية</h4>
                  <p className="text-[10px] text-zinc-500">المركز الوطني لتنمية القطاع غير الربحي</p>
                  <h2 className="text-base font-bold text-emerald-800 mt-1">{t("brand.name")}</h2>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200">
                    ترخيص رقم: NCNP-LIC-2024-9981
                  </span>
                </div>
                <div className="text-end">
                  <div className="w-16 h-16 border border-zinc-300 rounded-lg flex items-center justify-center bg-white shadow-2xs ms-auto">
                    <QrCode className="w-12 h-12 text-zinc-800" />
                  </div>
                  <span className="text-[9px] font-mono text-zinc-400 block mt-1">
                    MIN-NCNP-2026-{selectedMeetingForMinutes.id}
                  </span>
                </div>
              </div>

              {/* Title & Meeting Overview Card */}
              <div className="text-center space-y-1">
                <span className="text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-widest block">
                  وثيقة حوكمة رسمية معتمدة
                </span>
                <h3 className="text-lg font-black text-zinc-900">
                  {t("governance.minutes_title")} ({selectedMeetingForMinutes.meeting_number})
                </h3>
                <p className="text-xs text-zinc-600">{selectedMeetingForMinutes.meeting_title}</p>
              </div>

              {/* Meeting Meta Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-3.5 rounded-xl border border-zinc-200/70 shadow-2xs text-xs">
                <div>
                  <span className="text-[10px] font-medium text-zinc-400 block">{t("governance.meeting_type")}</span>
                  <span className="font-semibold text-zinc-800 block mt-0.5">
                    {t(`governance.type_${selectedMeetingForMinutes.meeting_type}`) || selectedMeetingForMinutes.meeting_type}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-medium text-zinc-400 block">{t("governance.meeting_date")}</span>
                  <span className="font-mono font-bold text-zinc-900 block mt-0.5">
                    {selectedMeetingForMinutes.meeting_date}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-medium text-zinc-400 block">{t("governance.location")}</span>
                  <span className="font-medium text-zinc-700 block mt-0.5">
                    {selectedMeetingForMinutes.location}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-medium text-zinc-400 block">{t("governance.quorum")}</span>
                  <span className="inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle className="w-3 h-3" />
                    <span>{t("governance.quorum_achieved")}</span>
                  </span>
                </div>
              </div>

              {/* Opening & Deliberation Statement */}
              <div className="p-3.5 bg-white rounded-xl border border-zinc-200/70 text-xs text-zinc-700 leading-relaxed space-y-1">
                <span className="font-bold text-zinc-900 block text-[11px]">وقائع وافتتاح الجلسة:</span>
                <p className="text-[11px] text-zinc-600">
                  {selectedMeetingForMinutes.minutes_text ||
                    "عُقد الاجتماع برئاسة رئيس مجلس الإدارة وبحضور أصحاب السعادة أعضاء المجلس المدرجة أسماؤهم وتوقيعاتهم الإلكترونية أدناه. وتحقق المجلس من اكتمال النصاب القانوني لصحة الانعقاد، ثم جرى استعراض جدول الأعمال ومناقشة تقارير الأداء والموازنات، وصدرت عن الاجتماع القرارات الرسمية المعتمدة التالية:"}
                </p>
              </div>

              {/* Approved Resolutions Section */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-zinc-900 block">
                  {t("governance.resolutions")} ({selectedMeetingForMinutes.resolutions.length})
                </span>
                <div className="space-y-2.5">
                  {selectedMeetingForMinutes.resolutions.map((res, idx) => (
                    <div
                      key={res.id}
                      className="p-3.5 rounded-xl bg-white border border-zinc-200/80 text-xs space-y-2 shadow-2xs"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-zinc-900 text-white font-mono text-[10px] font-bold flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <span className="font-bold text-zinc-900">{res.title}</span>
                          <span className="font-mono text-[10px] text-zinc-400">({res.resolution_number})</span>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          معتمد بالإجماع
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 ps-7 leading-relaxed">{res.description}</p>
                      <div className="ps-7 flex items-center gap-4 text-[10px] font-mono text-zinc-400 border-t border-zinc-100 pt-1.5">
                        <span className="text-emerald-700 font-bold">{t("governance.votes_for")}: {res.votes_for}</span>
                        <span className="text-rose-700">{t("governance.votes_against")}: {res.votes_against}</span>
                        <span>{t("governance.votes_abstain")}: {res.abstentions}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Digital Signatures Matrix */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-zinc-900 block">
                  سجل الحضور والتوقيعات الرقمية المعتمدة للمجلس ({selectedMeetingForMinutes.attendees.length})
                </span>
                <div className="overflow-x-auto border border-zinc-200 rounded-xl bg-white shadow-2xs">
                  <table className="w-full text-start text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-semibold">
                        <th className="px-3 py-2 text-start">عضو المجلس</th>
                        <th className="px-3 py-2 text-start">{t("governance.digital_sign_verification")}</th>
                        <th className="px-3 py-2 text-start">توقيت التوقيع</th>
                        <th className="px-3 py-2 text-end">حالة الاعتماد</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {selectedMeetingForMinutes.attendees.map((att) => (
                        <tr key={att.id}>
                          <td className="px-3 py-2 font-bold text-zinc-900">
                            {att.user?.name || "عضو مجلس إدارة"}
                          </td>
                          <td className="px-3 py-2 font-mono text-zinc-500 text-[10px]">
                            SIG-NCNP-2026-{att.id}84F
                          </td>
                          <td className="px-3 py-2 font-mono text-zinc-500 text-[10px]">
                            {att.signed_at || selectedMeetingForMinutes.meeting_date}
                          </td>
                          <td className="px-3 py-2 text-end">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              <CheckCircle className="w-2.5 h-2.5" />
                              <span>{t("governance.signed")}</span>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Regulatory NCNP Compliance Note */}
              <div className="flex items-center gap-2 p-3 bg-emerald-50/70 border border-emerald-200/80 rounded-xl text-emerald-900 text-xs">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <p className="text-[11px] font-medium leading-relaxed">
                  {t("governance.minutes_disclaimer")}
                </p>
              </div>

              {/* Signatures & Seal Block */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-zinc-200 text-center">
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-zinc-600 block">
                    {t("governance.board_secretary")}
                  </span>
                  <div className="border-b border-dashed border-zinc-300 w-24 mx-auto" />
                  <span className="text-[10px] text-zinc-400 block font-mono">تدوين المحضر</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-zinc-600 block">
                    {t("governance.board_chairman")}
                  </span>
                  <div className="border-b border-dashed border-zinc-300 w-24 mx-auto" />
                  <span className="text-[10px] text-zinc-400 block font-mono">مصادقة واعتماد</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-zinc-600 block">
                    {t("governance.digital_stamp")}
                  </span>
                  <div className="w-14 h-14 border border-emerald-300 rounded-full mx-auto flex items-center justify-center text-[9px] text-emerald-700 font-mono bg-emerald-50/50">
                    ختم المجلس
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Schedule New Governance Meeting */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-600" />
                <span>{t("governance.schedule_meeting")}</span>
              </h3>
              <button
                onClick={() => setIsScheduleModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleScheduleMeeting} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("governance.meeting_type")}
                  </label>
                  <select
                    value={meetingForm.meeting_type}
                    onChange={(e) => setMeetingForm({ ...meetingForm, meeting_type: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:outline-hidden"
                  >
                    <option value="board">{t("governance.type_board")}</option>
                    <option value="general_assembly_regular">{t("governance.type_general_regular")}</option>
                    <option value="general_assembly_extraordinary">{t("governance.type_general_extraordinary")}</option>
                    <option value="executive_committee">{t("governance.type_executive")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("governance.meeting_title_label")}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: اجتماع مجلس الإدارة الدوري الأول لعام 2026"
                    value={meetingForm.meeting_title}
                    onChange={(e) => setMeetingForm({ ...meetingForm, meeting_title: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("governance.meeting_date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={meetingForm.meeting_date}
                    onChange={(e) => setMeetingForm({ ...meetingForm, meeting_date: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("governance.start_time")}
                  </label>
                  <input
                    type="time"
                    value={meetingForm.start_time}
                    onChange={(e) => setMeetingForm({ ...meetingForm, start_time: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("governance.quorum")} (%)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={meetingForm.quorum_required}
                    onChange={(e) => setMeetingForm({ ...meetingForm, quorum_required: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("governance.location")}
                </label>
                <input
                  type="text"
                  required
                  placeholder="مقر الجمعية الرئيسي — قاعة الاجتماعات أو رابط الاتصال المرئي"
                  value={meetingForm.location}
                  onChange={(e) => setMeetingForm({ ...meetingForm, location: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:outline-hidden"
                />
              </div>

              {/* Invited Council Attendees */}
              <div className="space-y-2 pt-2 border-t border-zinc-100">
                <label className="block text-zinc-700 font-semibold">
                  {t("governance.select_attendees")} ({councilUsers.length})
                </label>
                <div className="max-h-36 overflow-y-auto p-2 bg-zinc-50 border border-zinc-200 rounded-lg space-y-1.5">
                  {councilUsers.length === 0 ? (
                    <p className="text-[11px] text-zinc-400 py-2 text-center">لا يوجد أعضاء مسجلون حالياً</p>
                  ) : (
                    councilUsers.map((u) => {
                      const isSelected = meetingForm.attendee_ids.includes(u.id);
                      return (
                        <label
                          key={u.id}
                          className="flex items-center justify-between p-2 rounded-md hover:bg-white transition cursor-pointer text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setMeetingForm({
                                    ...meetingForm,
                                    attendee_ids: [...meetingForm.attendee_ids, u.id],
                                  });
                                } else {
                                  setMeetingForm({
                                    ...meetingForm,
                                    attendee_ids: meetingForm.attendee_ids.filter((id) => id !== u.id),
                                  });
                                }
                              }}
                              className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                            />
                            <span className="font-medium text-zinc-900">{u.name}</span>
                          </div>
                          <span className="text-[10px] text-zinc-400 font-mono">{u.email}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Dynamic Agenda Items / Resolutions Builder */}
              <div className="space-y-3 pt-2 border-t border-zinc-100">
                <div className="flex items-center justify-between">
                  <label className="block text-zinc-700 font-semibold">
                    {t("governance.agenda_resolutions")}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMeetingForm({
                        ...meetingForm,
                        resolutions: [
                          ...meetingForm.resolutions,
                          { title: "", description: "", voting_type: "majority" },
                        ],
                      });
                    }}
                    className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{t("governance.add_agenda_item")}</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {meetingForm.resolutions.map((res, idx) => (
                    <div key={idx} className="p-3 bg-zinc-50 border border-zinc-200 rounded-lg space-y-2 relative">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-bold text-zinc-500">
                          بند جدول الأعمال #{idx + 1}
                        </span>
                        {meetingForm.resolutions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setMeetingForm({
                                ...meetingForm,
                                resolutions: meetingForm.resolutions.filter((_, i) => i !== idx),
                              });
                            }}
                            className="text-rose-500 hover:text-rose-700 cursor-pointer p-0.5"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        required
                        placeholder={t("governance.agenda_item_title")}
                        value={res.title}
                        onChange={(e) => {
                          const updated = [...meetingForm.resolutions];
                          updated[idx].title = e.target.value;
                          setMeetingForm({ ...meetingForm, resolutions: updated });
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded text-xs focus:outline-hidden"
                      />
                      <textarea
                        required
                        rows={2}
                        placeholder={t("governance.agenda_item_desc")}
                        value={res.description}
                        onChange={(e) => {
                          const updated = [...meetingForm.resolutions];
                          updated[idx].description = e.target.value;
                          setMeetingForm({ ...meetingForm, resolutions: updated });
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded text-xs focus:outline-hidden"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingMeeting}
                  className="px-4 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingMeeting ? t("common.loading") : t("governance.schedule_meeting")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Resolution to Existing Meeting */}
      {isAddResolutionOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-emerald-600" />
                <span>{t("governance.add_agenda_item")}</span>
              </h3>
              <button
                onClick={() => setIsAddResolutionOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddResolutionSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("governance.agenda_item_title")}
                </label>
                <input
                  type="text"
                  required
                  placeholder="موضوع البند المعروض للنقاش والاعتماد"
                  value={resolutionForm.title}
                  onChange={(e) => setResolutionForm({ ...resolutionForm, title: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("governance.agenda_item_desc")}
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="شرح البند أو نص القرار المعتمد..."
                  value={resolutionForm.description}
                  onChange={(e) => setResolutionForm({ ...resolutionForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  طبيعة التصويت
                </label>
                <select
                  value={resolutionForm.voting_type}
                  onChange={(e) => setResolutionForm({ ...resolutionForm, voting_type: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                >
                  <option value="majority">تصويت بالأغلبية</option>
                  <option value="unanimous">تصويت بالإجماع</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsAddResolutionOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingResolution}
                  className="px-4 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingResolution ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

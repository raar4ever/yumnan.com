"use client";
import { todayRiyadhIso } from "../../lib/formatDate";

import React, { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { KpiCard } from "../ui/KpiCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { ComplianceCalendarPanel } from "./ComplianceCalendarPanel";
import { Field, Input, Select, Textarea } from "../ui/Field";
import {
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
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
  Trash2,
} from "lucide-react";

type GovernanceTab = "compliance" | "meetings" | "memberships";
type BadgeTone = NonNullable<BadgeProps["tone"]>;
type MembershipType = "founding" | "active" | "associate" | "honorary";
type FeeStatus = "paid" | "due" | "exempt";
type MemberStatus = "active" | "suspended" | "resigned";
type VotingType = "majority" | "unanimous";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

interface ComplianceResponse {
  success: boolean;
  data: StandardItem[];
  overall_score: number;
}

interface MemberMetrics {
  total_members: number;
  eligible_voters: number;
  fees_paid_count: number;
  total_fees_collected: number;
}

interface MembershipsPayload {
  members: GeneralAssemblyMemberItem[];
  metrics: MemberMetrics;
}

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
  membership_type: MembershipType;
  annual_fee: number;
  fee_status: FeeStatus;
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

interface MemberFormState {
  member_code: string;
  full_name: string;
  national_id: string;
  membership_type: MembershipType;
  annual_fee: number;
  fee_status: FeeStatus;
  join_date: string;
  phone: string;
  email: string;
}

interface EditMemberFormState {
  full_name: string;
  national_id: string;
  membership_type: MembershipType;
  annual_fee: number;
  fee_status: FeeStatus;
  phone: string;
  email: string;
  status: MemberStatus;
}

interface MeetingResolutionDraft {
  title: string;
  description: string;
  voting_type: VotingType;
}

interface MeetingFormState {
  meeting_type: string;
  meeting_title: string;
  meeting_number: string;
  meeting_date: string;
  start_time: string;
  location: string;
  quorum_required: number;
  minutes_text: string;
  resolutions: MeetingResolutionDraft[];
  attendee_ids: number[];
}

interface ResolutionFormState {
  title: string;
  description: string;
  voting_type: VotingType;
}

const DEFAULT_MEMBER_METRICS: MemberMetrics = {
  total_members: 0,
  eligible_voters: 0,
  fees_paid_count: 0,
  total_fees_collected: 0,
};

const MEMBER_CREATE_FORM_ID = "governance-create-member-form";
const MEMBER_EDIT_FORM_ID = "governance-edit-member-form";
const STANDARD_UPDATE_FORM_ID = "governance-update-standard-form";
const MEETING_SCHEDULE_FORM_ID = "governance-schedule-meeting-form";
const RESOLUTION_ADD_FORM_ID = "governance-add-resolution-form";

function generateMemberCode(): string {
  return `GAM-${Math.floor(100 + Math.random() * 900)}`;
}

function createInitialMemberForm(): MemberFormState {
  return {
    member_code: generateMemberCode(),
    full_name: "",
    national_id: "",
    membership_type: "active",
    annual_fee: 500,
    fee_status: "paid",
    join_date: todayRiyadhIso(),
    phone: "+9665",
    email: "",
  };
}

function createInitialMeetingForm(): MeetingFormState {
  return {
    meeting_type: "board",
    meeting_title: "",
    meeting_number: "",
    meeting_date: todayRiyadhIso(),
    start_time: "18:00",
    location: "القاعة الرئيسية للمجلس وميدانياً وعبر Zoom",
    quorum_required: 51,
    minutes_text: "",
    resolutions: [
      {
        title: "اعتماد الموازنة التشغيلية والخطة التنموية",
        description:
          "الموافقة على بنود الموازنة التقديرية وتفويض الرئيس التنفيذي بالصرف وفق اللائحة المالية.",
        voting_type: "majority",
      },
    ],
    attendee_ids: [],
  };
}

function isMemberStatus(value: string): value is MemberStatus {
  return value === "active" || value === "suspended" || value === "resigned";
}

function isMembershipType(value: string): value is MembershipType {
  return (
    value === "founding" ||
    value === "active" ||
    value === "associate" ||
    value === "honorary"
  );
}

function isFeeStatus(value: string): value is FeeStatus {
  return value === "paid" || value === "due" || value === "exempt";
}

export function GovernanceView() {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const currency = t("common.sar") || tr("ر.س", "SAR");

  const [activeTab, setActiveTab] = useState<GovernanceTab>("compliance");
  const [standards, setStandards] = useState<StandardItem[]>([]);
  const [meetings, setMeetings] = useState<GovernanceMeetingItem[]>([]);
  const [members, setMembers] = useState<GeneralAssemblyMemberItem[]>([]);
  const [councilUsers, setCouncilUsers] = useState<CouncilUserItem[]>([]);
  const [memberMetrics, setMemberMetrics] = useState<MemberMetrics>(DEFAULT_MEMBER_METRICS);
  const [overallScore, setOverallScore] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Update Standard Drawer State
  const [selectedStandard, setSelectedStandard] = useState<StandardItem | null>(null);
  const [submittingStandard, setSubmittingStandard] = useState(false);
  const [standardForm, setStandardForm] = useState({
    status: "under_review",
    achieved_score: 0,
    evidence_path: "",
    lock: false,
  });
  const [standardError, setStandardError] = useState<string | null>(null);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);

  // Certified Board Meeting Minutes Modal State
  const [selectedMeetingForMinutes, setSelectedMeetingForMinutes] =
    useState<GovernanceMeetingItem | null>(null);
  const [showMinutesModal, setShowMinutesModal] = useState(false);

  // New Member Drawer State
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [submittingMember, setSubmittingMember] = useState(false);
  const [memberForm, setMemberForm] = useState<MemberFormState>(createInitialMemberForm);

  // Edit Member Drawer State
  const [editingMember, setEditingMember] = useState<GeneralAssemblyMemberItem | null>(null);
  const [submittingEditMember, setSubmittingEditMember] = useState(false);
  const [editMemberForm, setEditMemberForm] = useState<EditMemberFormState>({
    full_name: "",
    national_id: "",
    membership_type: "active",
    annual_fee: 500,
    fee_status: "paid",
    phone: "",
    email: "",
    status: "active",
  });

  // Schedule Meeting Drawer State
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [submittingMeeting, setSubmittingMeeting] = useState(false);
  const [meetingForm, setMeetingForm] = useState<MeetingFormState>(createInitialMeetingForm);

  // Add Resolution Drawer State
  const [isAddResolutionOpen, setIsAddResolutionOpen] = useState(false);
  const [selectedMeetingIdForResolution, setSelectedMeetingIdForResolution] =
    useState<number | null>(null);
  const [submittingResolution, setSubmittingResolution] = useState(false);
  const [resolutionForm, setResolutionForm] = useState<ResolutionFormState>({
    title: "",
    description: "",
    voting_type: "majority",
  });

  // Action Loading States
  const [votingResolutionId, setVotingResolutionId] = useState<number | null>(null);
  const [signingMeetingId, setSigningMeetingId] = useState<number | null>(null);

  // Enum / Status Meta Mappers (Arabic-first, zero raw English enum values)
  const getDimensionMeta = (dimension: string): { label: string; tone: BadgeTone } => {
    const key = (dimension || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      compliance: { label: tr("الامتثال والالتزام", "Compliance"), tone: "brand" },
      transparency: { label: tr("الشفافية والإفصاح", "Transparency"), tone: "info" },
      financial: { label: tr("السلامة المالية", "Financial safety"), tone: "success" },
    };
    return map[key] ?? { label: tr("معيار رقابي", "Governance standard"), tone: "neutral" };
  };

  const getComplianceStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
    const key = (status || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      fully_compliant: { label: tr("ممتثل بالكامل", "Fully compliant"), tone: "success" },
      compliant: { label: tr("ممتثل بالكامل", "Compliant"), tone: "success" },
      partially_compliant: { label: tr("ممتثل جزئياً", "Partially compliant"), tone: "warning" },
      partially: { label: tr("ممتثل جزئياً", "Partially compliant"), tone: "warning" },
      under_review: { label: tr("قيد التدقيق", "Under review"), tone: "info" },
      review: { label: tr("قيد التدقيق", "Under review"), tone: "info" },
      non_compliant: { label: tr("غير ممتثل", "Non-compliant"), tone: "danger" },
    };
    return map[key] ?? { label: tr("قيد المراجعة", "Pending review"), tone: "neutral" };
  };

  const getMeetingTypeMeta = (meetingType: string): { label: string; tone: BadgeTone } => {
    const key = (meetingType || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      board: { label: tr("مجلس الإدارة", "Board meeting"), tone: "info" },
      general_assembly_regular: {
        label: tr("جمعية عمومية عادية", "Regular general assembly"),
        tone: "brand",
      },
      general_assembly_extraordinary: {
        label: tr("جمعية عمومية غير عادية", "Extraordinary assembly"),
        tone: "warning",
      },
      executive_committee: { label: tr("لجنة تنفيذية", "Executive committee"), tone: "neutral" },
    };
    return map[key] ?? { label: tr("اجتماع حوكمة", "Governance meeting"), tone: "neutral" };
  };

  const getMeetingStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
    const key = (status || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      scheduled: { label: tr("مجدول", "Scheduled"), tone: "neutral" },
      in_progress: { label: tr("منعقد حالياً", "In progress"), tone: "warning" },
      completed: { label: tr("مكتمل ومعتمد", "Completed"), tone: "success" },
      canceled: { label: tr("ملغي", "Canceled"), tone: "danger" },
      cancelled: { label: tr("ملغي", "Cancelled"), tone: "danger" },
    };
    return map[key] ?? { label: tr("مجدول", "Scheduled"), tone: "neutral" };
  };

  const getResolutionStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
    const key = (status || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      approved: { label: tr("معتمد", "Approved"), tone: "success" },
      rejected: { label: tr("مرفوض", "Rejected"), tone: "danger" },
      pending: { label: tr("قيد التصويت", "Voting"), tone: "warning" },
      voting: { label: tr("قيد التصويت", "Voting"), tone: "warning" },
    };
    return map[key] ?? { label: tr("قيد التصويت", "Voting"), tone: "warning" };
  };

  const getMembershipTypeMeta = (type: string): { label: string; tone: BadgeTone } => {
    const key = (type || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      founding: { label: tr("مؤسس", "Founding"), tone: "brand" },
      active: { label: tr("عامل", "Active"), tone: "info" },
      associate: { label: tr("منتسب", "Associate"), tone: "neutral" },
      honorary: { label: tr("شرفي", "Honorary"), tone: "warning" },
    };
    return map[key] ?? { label: tr("عضو", "Member"), tone: "neutral" };
  };

  const getFeeStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
    const key = (status || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      paid: { label: tr("مسدد", "Paid"), tone: "success" },
      due: { label: tr("مستحق", "Due"), tone: "danger" },
      exempt: { label: tr("معفى", "Exempt"), tone: "neutral" },
    };
    return map[key] ?? { label: tr("غير محدد", "Unknown"), tone: "neutral" };
  };

  const fetchGovernanceData = useCallback(async () => {
    setLoading(true);
    try {
      const [compRes, meetRes, membRes, usersRes] = await Promise.all([
        apiRequest<ComplianceResponse>("/tenant/compliance-tracker"),
        apiRequest<ApiResponse<GovernanceMeetingItem[]>>("/tenant/meetings"),
        apiRequest<ApiResponse<MembershipsPayload>>("/tenant/memberships"),
        apiRequest<ApiResponse<CouncilUserItem[]>>("/tenant/governance/members"),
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
        setMemberMetrics(membRes.data.metrics || DEFAULT_MEMBER_METRICS);
      }
      if (usersRes?.success && Array.isArray(usersRes.data)) {
        setCouncilUsers(usersRes.data);
      }
    } catch (err: unknown) {
      console.error("Failed to load governance data", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const [compRes, meetRes, membRes, usersRes] = await Promise.all([
          apiRequest<ComplianceResponse>("/tenant/compliance-tracker"),
          apiRequest<ApiResponse<GovernanceMeetingItem[]>>("/tenant/meetings"),
          apiRequest<ApiResponse<MembershipsPayload>>("/tenant/memberships"),
          apiRequest<ApiResponse<CouncilUserItem[]>>("/tenant/governance/members"),
        ]);
        if (!active) return;
        if (compRes.success) {
          setStandards(compRes.data);
          setOverallScore(compRes.overall_score);
        }
        if (meetRes.success) {
          setMeetings(meetRes.data);
        }
        if (membRes.success && membRes.data) {
          setMembers(membRes.data.members || []);
          setMemberMetrics(membRes.data.metrics || DEFAULT_MEMBER_METRICS);
        }
        if (usersRes?.success && Array.isArray(usersRes.data)) {
          setCouncilUsers(usersRes.data);
        }
      } catch (err: unknown) {
        console.error("Failed to load governance data", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!showMinutesModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowMinutesModal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showMinutesModal]);

  const handleScheduleMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingMeeting(true);
    try {
      const res = await apiRequest<ApiResponse<GovernanceMeetingItem>>("/tenant/meetings", {
        method: "POST",
        body: JSON.stringify(meetingForm),
      });
      if (res.success) {
        setIsScheduleModalOpen(false);
        setMeetingForm(createInitialMeetingForm());
        await fetchGovernanceData();
      }
    } catch (err: unknown) {
      console.error("Failed to schedule meeting:", err);
    } finally {
      setSubmittingMeeting(false);
    }
  };

  const handleVoteResolution = async (
    resolutionId: number,
    vote: "for" | "against" | "abstain"
  ) => {
    setVotingResolutionId(resolutionId);
    try {
      const res = await apiRequest<ApiResponse<unknown>>(
        `/tenant/meetings/resolutions/${resolutionId}/vote`,
        {
          method: "POST",
          body: JSON.stringify({ vote }),
        }
      );
      if (res.success) {
        await fetchGovernanceData();
      }
    } catch (err: unknown) {
      console.error("Failed to vote on resolution:", err);
    } finally {
      setVotingResolutionId(null);
    }
  };

  const handleSignMeeting = async (meetingId: number) => {
    setSigningMeetingId(meetingId);
    try {
      const res = await apiRequest<ApiResponse<unknown>>(`/tenant/meetings/${meetingId}/sign`, {
        method: "POST",
      });
      if (res.success) {
        await fetchGovernanceData();
      }
    } catch (err: unknown) {
      console.error("Failed to digitally sign meeting:", err);
    } finally {
      setSigningMeetingId(null);
    }
  };

  const handleUpdateMeetingStatus = async (meetingId: number, status: string) => {
    try {
      const res = await apiRequest<ApiResponse<unknown>>(`/tenant/meetings/${meetingId}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      if (res.success) {
        await fetchGovernanceData();
      }
    } catch (err: unknown) {
      console.error("Failed to update meeting status:", err);
    }
  };

  const handleAddResolutionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMeetingIdForResolution) return;
    setSubmittingResolution(true);
    try {
      const res = await apiRequest<ApiResponse<unknown>>(
        `/tenant/meetings/${selectedMeetingIdForResolution}/resolutions`,
        {
          method: "POST",
          body: JSON.stringify(resolutionForm),
        }
      );
      if (res.success) {
        setIsAddResolutionOpen(false);
        setResolutionForm({ title: "", description: "", voting_type: "majority" });
        await fetchGovernanceData();
      }
    } catch (err: unknown) {
      console.error("Failed to add resolution:", err);
    } finally {
      setSubmittingResolution(false);
    }
  };

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingMember(true);
      await apiRequest<ApiResponse<GeneralAssemblyMemberItem>>("/tenant/memberships", {
        method: "POST",
        body: JSON.stringify(memberForm),
      });
      setIsMemberModalOpen(false);
      setMemberForm(createInitialMemberForm());
      await fetchGovernanceData();
    } catch (err: unknown) {
      console.error("Failed to add member:", err);
    } finally {
      setSubmittingMember(false);
    }
  };

  const handleUpdateFeeStatus = async (id: number, status: FeeStatus) => {
    try {
      await apiRequest<ApiResponse<unknown>>(`/tenant/memberships/${id}/fee-status`, {
        method: "POST",
        body: JSON.stringify({ fee_status: status }),
      });
      await fetchGovernanceData();
    } catch (err: unknown) {
      console.error("Failed to update fee status:", err);
    }
  };

  const handleOpenEditMember = (member: GeneralAssemblyMemberItem) => {
    setEditingMember(member);
    setEditMemberForm({
      full_name: member.full_name,
      national_id: member.national_id,
      membership_type: isMembershipType(member.membership_type)
        ? member.membership_type
        : "active",
      annual_fee: Number(member.annual_fee) || 0,
      fee_status: isFeeStatus(member.fee_status) ? member.fee_status : "paid",
      phone: member.phone || "",
      email: member.email || "",
      status: isMemberStatus(member.status) ? member.status : "active",
    });
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    try {
      setSubmittingEditMember(true);
      await apiRequest<ApiResponse<GeneralAssemblyMemberItem>>(
        `/tenant/memberships/${editingMember.id}`,
        {
          method: "PUT",
          body: JSON.stringify(editMemberForm),
        }
      );
      setEditingMember(null);
      await fetchGovernanceData();
    } catch (err: unknown) {
      console.error("Failed to update member:", err);
    } finally {
      setSubmittingEditMember(false);
    }
  };

  const handleOpenUpdateModal = (st: StandardItem) => {
    setSelectedStandard(st);
    setStandardError(null);
    setEvidenceFile(null);
    setStandardForm({
      status: st.status,
      achieved_score: st.achieved_score,
      evidence_path: st.evidence_path || "",
      lock: false,
    });
  };

  const handleUpdateStandard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStandard) return;
    setSubmittingStandard(true);
    setStandardError(null);
    try {
      const fd = new FormData();
      fd.append("status", standardForm.status);
      fd.append("achieved_score", String(standardForm.achieved_score));
      if (standardForm.evidence_path) fd.append("evidence_path", standardForm.evidence_path);
      fd.append("lock", standardForm.lock ? "1" : "0");
      if (evidenceFile) fd.append("evidence_file", evidenceFile);

      const res = await apiRequest<ApiResponse<StandardItem>>(
        `/tenant/compliance-tracker/${selectedStandard.id}`,
        {
          method: "POST",
          body: fd,
        }
      );
      if (res.success) {
        setSelectedStandard(null);
        setEvidenceFile(null);
        await fetchGovernanceData();
      }
    } catch (err: unknown) {
      setStandardError(err instanceof Error ? err.message : tr("تعذّر تحديث المعيار", "Failed to update standard"));
    } finally {
      setSubmittingStandard(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Main Actions */}
      <PageHeader
        title={t("governance.title")}
        subtitle={t("governance.subtitle")}
        icon={<ShieldCheck className="w-5 h-5" />}
        actions={
          <>
            {activeTab === "meetings" && (
              <Button onClick={() => setIsScheduleModalOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>{t("governance.schedule_meeting")}</span>
              </Button>
            )}
            {activeTab === "memberships" && (
              <Button onClick={() => setIsMemberModalOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>{t("memberships.add_member")}</span>
              </Button>
            )}
            <Button
              variant="secondary"
              size="icon"
              onClick={fetchGovernanceData}
              disabled={loading}
              aria-label={t("common.refresh")}
              title={t("common.refresh")}
              className="h-10 w-10"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </>
        }
      />

      {/* Sub-Tabs Navigation */}
      <Tabs<GovernanceTab>
        value={activeTab}
        onChange={setActiveTab}
        items={[
          {
            id: "compliance",
            label: t("governance.tab_compliance"),
            icon: ShieldCheck,
            count: standards.length,
          },
          {
            id: "meetings",
            label: t("governance.tab_meetings"),
            icon: Calendar,
            count: meetings.length,
          },
          {
            id: "memberships",
            label: t("memberships.tab_members"),
            icon: Users,
            count: members.length,
          },
        ]}
      />

      {/* TAB 1: NCNP Compliance Matrix */}
      {activeTab === "compliance" && (
        <div className="space-y-6">
          {/* Readiness Gauge Banner */}
          <SurfaceCard className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-card bg-success-soft text-success flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">{t("governance.overall_score")}</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  {t("governance.ncnp_standards_desc")}
                </p>
              </div>
            </div>

            <div className="flex items-baseline gap-2 bg-surface-muted px-4 py-2 rounded-control border border-line">
              <span className="text-2xl font-bold font-mono tracking-tight text-success tabular-nums">
                {overallScore}%
              </span>
              <span className="text-xs text-ink-muted font-mono">/ 100%</span>
            </div>
          </SurfaceCard>

          {/* TAB 1: NCNP Compliance Matrix */}
          <ComplianceCalendarPanel
            isAr={isAr}
            hasStandards={standards.length > 0}
            onSeeded={() => void fetchGovernanceData()}
          />

          {/* Standards Table */}
          {loading ? (
            <SurfaceCard className="py-14 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <p className="text-xs text-ink-muted font-medium">{t("common.loading")}</p>
            </SurfaceCard>
          ) : standards.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title={tr("لا توجد معايير امتثال مسجلة", "No compliance standards")}
              description={tr(
                "حمّل معايير الحوكمة المنشورة للمركز الوطني (6 معايير) للبدء بالتقييم وإرفاق الأدلة.",
                "Load the 6 official NCNP governance standards to begin evaluation and evidence collection."
              )}
              action={
                <Button
                  variant="accent"
                  onClick={async () => {
                    try {
                      await apiRequest("/tenant/compliance-tracker/seed-ncnp", {
                        method: "POST",
                        body: JSON.stringify({}),
                      });
                      await fetchGovernanceData();
                    } catch (err) {
                      console.error("Seed NCNP failed", err);
                    }
                  }}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{tr("تحميل معايير المركز الوطني (NCNP)", "Load NCNP Standards")}</span>
                </Button>
              }
            />
          ) : (
            <SurfaceCard className="overflow-hidden space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-line">
                <h3 className="text-sm font-bold text-ink">{t("governance.tab_compliance")}</h3>
                <span className="text-xs font-mono text-ink-muted tabular-nums">
                  {standards.length} {t("governance.standards_count")}
                </span>
              </div>

              <div className="overflow-x-auto border border-line rounded-card">
                <table className="w-full text-start text-xs border-collapse">
                  <thead>
                    <tr className="bg-surface-muted/70 text-2xs font-semibold text-ink-muted border-b border-line">
                      <th className="px-4 py-2.5 text-start">{t("governance.standard_code")}</th>
                      <th className="px-4 py-2.5 text-start">{t("governance.standard_name")}</th>
                      <th className="px-4 py-2.5 text-start">{t("governance.dimension")}</th>
                      <th className="px-4 py-2.5 text-start">{tr("المقيّم والدليل", "Evaluator & Evidence")}</th>
                      <th className="px-4 py-2.5 text-center">{t("governance.achieved")}</th>
                      <th className="px-4 py-2.5 text-center">{t("common.status")}</th>
                      <th className="px-4 py-2.5 text-end">{t("common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {standards.map((st) => {
                      const dimensionMeta = getDimensionMeta(st.dimension);
                      const statusMeta = getComplianceStatusMeta(st.status);
                      const isLocked = Boolean((st as any).is_locked);
                      const evaluatorName = (st as any).evaluator_name as string | null;
                      return (
                        <tr
                          key={st.id}
                          className="hover:bg-surface-muted/50 transition-colors"
                        >
                          <td className="px-4 py-3 font-mono font-bold text-ink">
                            {st.standard_code}
                          </td>
                          <td className="px-4 py-3 font-semibold text-ink">
                            {st.standard_name}
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone={dimensionMeta.tone}>{dimensionMeta.label}</Badge>
                          </td>
                          <td className="px-4 py-3 text-2xs text-ink-soft">
                            <div>{evaluatorName || tr("لم يُقيّم بعد", "Not evaluated")}</div>
                            {st.evidence_path && (
                              <a
                                href={st.evidence_path}
                                target="_blank"
                                rel="noreferrer"
                                dir="ltr"
                                className="font-mono text-brand hover:underline truncate max-w-[180px] block"
                              >
                                {tr("عرض الدليل المرفق", "View Evidence")}
                              </a>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center font-mono font-bold text-success tabular-nums">
                            {st.achieved_score}%
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                              {isLocked && (
                                <Badge tone="brand" className="text-[10px]">
                                  {tr("معتمد ومقفول", "Approved & Locked")}
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-end">
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={isLocked}
                              onClick={() => handleOpenUpdateModal(st)}
                              aria-label={t("governance.update_standard")}
                              title={isLocked ? tr("مقفول", "Locked") : t("governance.update_standard")}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
          )}
        </div>
      )}

      {/* TAB 2: Board Meetings & Official Resolutions */}
      {activeTab === "meetings" && (
        <div className="space-y-4">
          {loading ? (
            <SurfaceCard className="py-14 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <p className="text-xs text-ink-muted font-medium">{t("common.loading")}</p>
            </SurfaceCard>
          ) : meetings.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title={tr("لا توجد اجتماعات مسجلة", "No meetings scheduled")}
              description={tr(
                "جدول اجتماعات مجلس الإدارة والجمعية العمومية وتابع التصويت والمحاضر المعتمدة.",
                "Schedule board and general assembly meetings and track voting and minutes."
              )}
              action={
                <Button onClick={() => setIsScheduleModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("governance.schedule_meeting")}</span>
                </Button>
              }
            />
          ) : (
            <SurfaceCard className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line">
                <div>
                  <h2 className="text-sm font-bold text-ink">{t("governance.tab_meetings")}</h2>
                  <p className="text-xs text-ink-muted mt-0.5">{t("governance.resolutions")}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-ink-muted tabular-nums">
                    {meetings.length} {tr("اجتماع", "meetings")}
                  </span>
                  <Button size="sm" onClick={() => setIsScheduleModalOpen(true)}>
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t("governance.schedule_meeting")}</span>
                  </Button>
                </div>
              </div>

              <div className="space-y-4">
                {meetings.map((meeting) => {
                  const typeMeta = getMeetingTypeMeta(meeting.meeting_type);
                  const statusMeta = getMeetingStatusMeta(meeting.status);

                  return (
                    <div
                      key={meeting.id}
                      className="p-5 rounded-card border border-line bg-surface-muted/35 hover:bg-surface transition-colors space-y-4"
                    >
                      {/* Meeting Header */}
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-line">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone="brand" className="font-mono">
                              {meeting.meeting_number}
                            </Badge>
                            <Badge tone={typeMeta.tone}>{typeMeta.label}</Badge>
                            <Badge tone={meeting.quorum_achieved ? "success" : "danger"}>
                              {meeting.quorum_achieved
                                ? t("governance.quorum_achieved")
                                : t("governance.quorum_failed")}
                            </Badge>
                            <Badge tone={statusMeta.tone}>
                              {meeting.status === "in_progress" && (
                                <span className="w-1.5 h-1.5 rounded-full bg-warning animate-ping" />
                              )}
                              <span>{statusMeta.label}</span>
                            </Badge>
                            <Badge tone={(meeting as any).approval_status === "signed_approved" || meeting.is_locked ? "success" : "neutral"}>
                              {(meeting as any).approval_status === "signed_approved" || meeting.is_locked
                                ? tr("محضر معتمد وموقّع", "Minutes Signed")
                                : (meeting as any).approval_status === "minutes_uploaded"
                                ? tr("محضر بانتظار التوقيع", "Minutes Uploaded")
                                : tr("مسودة محضر", "Draft Minutes")}
                            </Badge>
                          </div>
                          <h3 className="text-sm font-bold text-ink">{meeting.meeting_title}</h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="text-xs text-ink-muted space-y-0.5 text-start lg:text-end font-mono me-2">
                            <div>
                              {t("governance.meeting_date")}:{" "}
                              <span className="text-ink font-semibold">{meeting.meeting_date}</span>{" "}
                              {meeting.start_time ? `(${meeting.start_time})` : ""}
                            </div>
                            <div className="text-ink-muted text-2xs font-sans">
                              {t("governance.location")}: {meeting.location}
                            </div>
                          </div>

                          {!meeting.is_locked && (
                            <Button
                              size="sm"
                              variant="accent"
                              onClick={async () => {
                                const minutes = window.prompt(
                                  tr("أدخل ملخص محضر الاجتماع للاعتماد والتوقيع النهائي:", "Enter meeting minutes to approve and sign:"),
                                  meeting.minutes_text || ""
                                );
                                if (!minutes || minutes.trim().length < 10) return;
                                try {
                                  await apiRequest(`/tenant/meetings/${meeting.id}/approve`, {
                                    method: "POST",
                                    body: JSON.stringify({
                                      approval_status: "signed_approved",
                                      minutes_text: minutes.trim(),
                                      quorum_achieved: true,
                                    }),
                                  });
                                  await fetchGovernanceData();
                                } catch (err) {
                                  console.error("Approve meeting failed", err);
                                }
                              }}
                            >
                              <span>{tr("اعتماد وتوقيع المحضر", "Approve & Sign")}</span>
                            </Button>
                          )}

                          {/* Interactive Session Controls */}
                          {meeting.status === "scheduled" && (
                            <Button
                              size="sm"
                              onClick={() => handleUpdateMeetingStatus(meeting.id, "in_progress")}
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>{t("governance.start_session")}</span>
                            </Button>
                          )}

                          {meeting.status === "in_progress" && (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setSelectedMeetingIdForResolution(meeting.id);
                                  setIsAddResolutionOpen(true);
                                }}
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{t("governance.add_agenda_item")}</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="accent"
                                onClick={() => handleSignMeeting(meeting.id)}
                                disabled={signingMeetingId === meeting.id}
                              >
                                <PenTool className="w-3.5 h-3.5" />
                                <span>
                                  {signingMeetingId === meeting.id
                                    ? t("common.loading")
                                    : t("governance.sign_digitally_action")}
                                </span>
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleUpdateMeetingStatus(meeting.id, "completed")}
                              >
                                <Lock className="w-3.5 h-3.5" />
                                <span>{t("governance.complete_session")}</span>
                              </Button>
                            </>
                          )}

                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setSelectedMeetingForMinutes(meeting);
                              setShowMinutesModal(true);
                            }}
                          >
                            <FileText className="w-3.5 h-3.5 text-brand" />
                            <span>{t("governance.view_minutes")}</span>
                          </Button>
                        </div>
                      </div>

                      {/* Attendees */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-semibold text-ink-soft">
                          <div className="flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-ink-muted" />
                            <span>
                              {t("governance.attendees")} ({meeting.attendees.length})
                            </span>
                          </div>
                          <span className="text-2xs font-mono text-ink-muted tabular-nums">
                            {t("governance.quorum")}: %{meeting.quorum_required}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {meeting.attendees.map((att) => (
                            <div
                              key={att.id}
                              className="flex items-center gap-2 px-2.5 py-1 rounded-control bg-surface border border-line text-xs text-ink-soft"
                            >
                              <span className="font-medium text-ink">
                                {att.user?.name || tr("عضو مجلس", "Board member")}
                              </span>
                              {att.signed_digitally ? (
                                <Badge tone="success">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>{t("governance.signed")}</span>
                                </Badge>
                              ) : (
                                <Badge tone="neutral">{t("governance.not_signed")}</Badge>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Resolutions and Interactive Voting */}
                      <div className="space-y-2.5 pt-3 border-t border-line">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                            <FileCheck className="w-3.5 h-3.5 text-brand" />
                            <span>
                              {t("governance.resolutions")} ({meeting.resolutions.length})
                            </span>
                          </div>
                          {meeting.status === "in_progress" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setSelectedMeetingIdForResolution(meeting.id);
                                setIsAddResolutionOpen(true);
                              }}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>{t("governance.add_agenda_item")}</span>
                            </Button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {meeting.resolutions.map((res) => {
                            const resStatus = getResolutionStatusMeta(res.status);
                            return (
                              <div
                                key={res.id}
                                className="p-3.5 rounded-card bg-surface border border-line space-y-2 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-2xs font-bold text-ink-soft">
                                    {res.resolution_number}
                                  </span>
                                  <Badge tone={resStatus.tone}>{resStatus.label}</Badge>
                                </div>
                                <h4 className="font-bold text-ink">{res.title}</h4>
                                <p className="text-2xs text-ink-muted leading-relaxed">
                                  {res.description}
                                </p>

                                {/* Voting Tally & Interactive Voting Buttons */}
                                <div className="pt-2 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <div className="flex items-center gap-3 text-2xs font-mono text-ink-muted tabular-nums">
                                    <span className="text-success font-bold">
                                      {t("governance.votes_for")}: {res.votes_for}
                                    </span>
                                    <span className="text-danger font-semibold">
                                      {t("governance.votes_against")}: {res.votes_against}
                                    </span>
                                    <span>
                                      {t("governance.votes_abstain")}: {res.abstentions}
                                    </span>
                                  </div>

                                  {meeting.status === "in_progress" && (
                                    <div className="flex items-center gap-1.5">
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => handleVoteResolution(res.id, "for")}
                                        disabled={votingResolutionId === res.id}
                                        title={t("governance.vote_for_action")}
                                        className="h-7 px-2 text-2xs text-success"
                                      >
                                        <ThumbsUp className="w-3 h-3" />
                                        <span>{t("governance.vote_for_action")}</span>
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="danger-soft"
                                        onClick={() => handleVoteResolution(res.id, "against")}
                                        disabled={votingResolutionId === res.id}
                                        title={t("governance.vote_against_action")}
                                        className="h-7 px-2 text-2xs"
                                      >
                                        <ThumbsDown className="w-3 h-3" />
                                        <span>{t("governance.vote_against_action")}</span>
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleVoteResolution(res.id, "abstain")}
                                        disabled={votingResolutionId === res.id}
                                        title={t("governance.vote_abstain_action")}
                                        className="h-7 px-2 text-2xs"
                                      >
                                        <Minus className="w-3 h-3" />
                                        <span>{t("governance.vote_abstain_action")}</span>
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </SurfaceCard>
          )}
        </div>
      )}

      {/* TAB 3: General Assembly Members */}
      {activeTab === "memberships" && (
        <div className="space-y-6">
          {/* Members KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label={t("memberships.metric_total_members")}
              value={memberMetrics.total_members}
              tone="navy"
              icon={<Users className="w-5 h-5" />}
            />
            <KpiCard
              label={t("memberships.metric_eligible_voters")}
              value={memberMetrics.eligible_voters}
              tone="emerald"
              icon={<Vote className="w-5 h-5" />}
            />
            <KpiCard
              label={t("memberships.metric_fees_paid")}
              value={memberMetrics.fees_paid_count}
              tone="sky"
              icon={<CheckCircle2 className="w-5 h-5" />}
            />
            <KpiCard
              label={t("memberships.metric_total_fees")}
              value={Number(memberMetrics.total_fees_collected).toLocaleString()}
              unit={currency}
              tone="amber"
              icon={<ShieldCheck className="w-5 h-5" />}
            />
          </div>

          {/* Members Table */}
          {loading ? (
            <SurfaceCard className="py-14 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <p className="text-xs text-ink-muted font-medium">{t("common.loading")}</p>
            </SurfaceCard>
          ) : members.length === 0 ? (
            <EmptyState
              icon={Users}
              title={tr("لا يوجد أعضاء مسجلون", "No assembly members")}
              description={tr(
                "سجّل أعضاء الجمعية العمومية وتابع الاشتراكات وأهلية التصويت.",
                "Register general assembly members and track fees and voting eligibility."
              )}
              action={
                <Button onClick={() => setIsMemberModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("memberships.add_member")}</span>
                </Button>
              }
            />
          ) : (
            <SurfaceCard className="overflow-hidden space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line">
                <div>
                  <h3 className="text-sm font-bold text-ink">{t("memberships.title")}</h3>
                  <p className="text-xs text-ink-muted mt-0.5">{t("memberships.subtitle")}</p>
                </div>
                <Button size="sm" onClick={() => setIsMemberModalOpen(true)}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t("memberships.add_member")}</span>
                </Button>
              </div>

              <div className="overflow-x-auto border border-line rounded-card">
                <table className="w-full text-start text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-line text-ink-muted text-2xs font-semibold bg-surface-muted/70">
                      <th className="py-2.5 px-3 text-start">{t("memberships.member_code")}</th>
                      <th className="py-2.5 px-3 text-start">{t("memberships.full_name")}</th>
                      <th className="py-2.5 px-3 text-start">
                        {t("memberships.membership_type")}
                      </th>
                      <th className="py-2.5 px-3 text-start">{t("memberships.annual_fee")}</th>
                      <th className="py-2.5 px-3 text-start">{t("memberships.fee_status")}</th>
                      <th className="py-2.5 px-3 text-start">
                        {t("memberships.voting_eligibility")}
                      </th>
                      <th className="py-2.5 px-3 text-end">{t("common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {members.map((m) => {
                      const typeMeta = getMembershipTypeMeta(m.membership_type);
                      const feeMeta = getFeeStatusMeta(m.fee_status);
                      return (
                        <tr key={m.id} className="hover:bg-surface-muted/50 transition-colors">
                          <td className="py-3 px-3 font-mono text-ink-soft font-semibold">
                            {m.member_code}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-ink">{m.full_name}</div>
                            <div className="text-2xs text-ink-muted font-mono">{m.national_id}</div>
                          </td>
                          <td className="py-3 px-3">
                            <Badge tone={typeMeta.tone}>{typeMeta.label}</Badge>
                          </td>
                          <td className="py-3 px-3 font-mono text-ink tabular-nums">
                            {Number(m.annual_fee).toLocaleString()} {currency}
                          </td>
                          <td className="py-3 px-3">
                            <Badge tone={feeMeta.tone}>{feeMeta.label}</Badge>
                          </td>
                          <td className="py-3 px-3">
                            {m.voting_eligible ? (
                              <Badge tone="success">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{t("memberships.eligible")}</span>
                              </Badge>
                            ) : (
                              <Badge tone="neutral">
                                <X className="w-3 h-3" />
                                <span>{t("memberships.not_eligible")}</span>
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-3 text-end">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleOpenEditMember(m)}
                                title={t("common.edit") || tr("تعديل", "Edit")}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>{t("common.edit") || tr("تعديل", "Edit")}</span>
                              </Button>
                              {m.fee_status === "due" && (
                                <Button
                                  size="sm"
                                  onClick={() => handleUpdateFeeStatus(m.id, "paid")}
                                >
                                  <span>{t("memberships.mark_paid")}</span>
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
          )}
        </div>
      )}

      {/* DRAWER: Register New Member */}
      <Drawer
        open={isMemberModalOpen}
        onClose={() => setIsMemberModalOpen(false)}
        title={t("memberships.add_member")}
        footer={
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              form={MEMBER_CREATE_FORM_ID}
              disabled={submittingMember}
              className="flex-1"
            >
              {submittingMember ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setIsMemberModalOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={MEMBER_CREATE_FORM_ID} onSubmit={handleCreateMember} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("memberships.member_code")} required>
              <Input
                type="text"
                required
                value={memberForm.member_code}
                onChange={(e) => setMemberForm({ ...memberForm, member_code: e.target.value })}
                className="font-mono"
              />
            </Field>
            <Field label={t("memberships.full_name")} required>
              <Input
                type="text"
                required
                value={memberForm.full_name}
                onChange={(e) => setMemberForm({ ...memberForm, full_name: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("memberships.national_id")} required>
              <Input
                type="text"
                required
                value={memberForm.national_id}
                onChange={(e) => setMemberForm({ ...memberForm, national_id: e.target.value })}
                className="font-mono"
              />
            </Field>
            <Field label={t("memberships.membership_type")} required>
              <Select
                value={memberForm.membership_type}
                onChange={(e) => {
                  const val = e.target.value;
                  if (isMembershipType(val)) {
                    setMemberForm({ ...memberForm, membership_type: val });
                  }
                }}
              >
                <option value="founding">{t("memberships.type_founding")}</option>
                <option value="active">{t("memberships.type_active")}</option>
                <option value="associate">{t("memberships.type_associate")}</option>
                <option value="honorary">{t("memberships.type_honorary")}</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={`${t("memberships.annual_fee")} (${currency})`}>
              <Input
                type="number"
                min="0"
                value={memberForm.annual_fee}
                onChange={(e) =>
                  setMemberForm({ ...memberForm, annual_fee: Number(e.target.value) })
                }
                className="font-mono tabular-nums"
              />
            </Field>
            <Field label={t("memberships.fee_status")}>
              <Select
                value={memberForm.fee_status}
                onChange={(e) => {
                  const val = e.target.value;
                  if (isFeeStatus(val)) {
                    setMemberForm({ ...memberForm, fee_status: val });
                  }
                }}
              >
                <option value="paid">{t("memberships.fee_paid")}</option>
                <option value="due">{t("memberships.fee_due")}</option>
                <option value="exempt">{t("memberships.fee_exempt")}</option>
              </Select>
            </Field>
          </div>
        </form>
      </Drawer>

      {/* DRAWER: Edit General Assembly Member */}
      <Drawer
        open={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title={tr("تعديل بيانات العضو", "Edit member")}
        description={editingMember ? editingMember.member_code : undefined}
        footer={
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              form={MEMBER_EDIT_FORM_ID}
              disabled={submittingEditMember}
              className="flex-1"
            >
              {submittingEditMember ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setEditingMember(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        {editingMember && (
          <form id={MEMBER_EDIT_FORM_ID} onSubmit={handleUpdateMember} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={t("memberships.member_code")}>
                <Input
                  type="text"
                  disabled
                  value={editingMember.member_code}
                  className="font-mono"
                />
              </Field>
              <Field label={t("memberships.full_name")} required>
                <Input
                  type="text"
                  required
                  value={editMemberForm.full_name}
                  onChange={(e) =>
                    setEditMemberForm({ ...editMemberForm, full_name: e.target.value })
                  }
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={t("memberships.national_id")} required>
                <Input
                  type="text"
                  required
                  value={editMemberForm.national_id}
                  onChange={(e) =>
                    setEditMemberForm({ ...editMemberForm, national_id: e.target.value })
                  }
                  className="font-mono"
                />
              </Field>
              <Field label={t("memberships.membership_type")} required>
                <Select
                  value={editMemberForm.membership_type}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isMembershipType(val)) {
                      setEditMemberForm({ ...editMemberForm, membership_type: val });
                    }
                  }}
                >
                  <option value="founding">{t("memberships.type_founding")}</option>
                  <option value="active">{t("memberships.type_active")}</option>
                  <option value="associate">{t("memberships.type_associate")}</option>
                  <option value="honorary">{t("memberships.type_honorary")}</option>
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={tr("رقم الجوال", "Phone")}>
                <Input
                  type="text"
                  value={editMemberForm.phone}
                  onChange={(e) => setEditMemberForm({ ...editMemberForm, phone: e.target.value })}
                  className="font-mono"
                />
              </Field>
              <Field label={tr("البريد الإلكتروني", "Email")}>
                <Input
                  type="email"
                  value={editMemberForm.email}
                  onChange={(e) => setEditMemberForm({ ...editMemberForm, email: e.target.value })}
                  className="font-mono"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label={`${t("memberships.annual_fee")} (${currency})`} required>
                <Input
                  type="number"
                  min="0"
                  required
                  value={editMemberForm.annual_fee}
                  onChange={(e) =>
                    setEditMemberForm({ ...editMemberForm, annual_fee: Number(e.target.value) })
                  }
                  className="font-mono tabular-nums"
                />
              </Field>
              <Field label={t("memberships.fee_status")}>
                <Select
                  value={editMemberForm.fee_status}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isFeeStatus(val)) {
                      setEditMemberForm({ ...editMemberForm, fee_status: val });
                    }
                  }}
                >
                  <option value="paid">{t("memberships.fee_paid")}</option>
                  <option value="due">{t("memberships.fee_due")}</option>
                  <option value="exempt">{t("memberships.fee_exempt")}</option>
                </Select>
              </Field>
              <Field label={t("common.status")}>
                <Select
                  value={editMemberForm.status}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isMemberStatus(val)) {
                      setEditMemberForm({ ...editMemberForm, status: val });
                    }
                  }}
                >
                  <option value="active">{tr("نشط", "Active")}</option>
                  <option value="suspended">{tr("موقوف", "Suspended")}</option>
                  <option value="resigned">{tr("منسحب", "Resigned")}</option>
                </Select>
              </Field>
            </div>
          </form>
        )}
      </Drawer>

      {/* DRAWER: Update Compliance Standard Score */}
      <Drawer
        open={Boolean(selectedStandard)}
        onClose={() => setSelectedStandard(null)}
        title={t("governance.update_modal_title")}
        description={
          selectedStandard
            ? `${selectedStandard.standard_code} — ${selectedStandard.standard_name}`
            : undefined
        }
        footer={
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              form={STANDARD_UPDATE_FORM_ID}
              disabled={submittingStandard}
              className="flex-1"
            >
              {submittingStandard ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setSelectedStandard(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={STANDARD_UPDATE_FORM_ID} onSubmit={handleUpdateStandard} className="space-y-4">
          <Field label={t("common.status")} required>
            <Select
              value={standardForm.status}
              onChange={(e) => setStandardForm({ ...standardForm, status: e.target.value })}
            >
              <option value="fully_compliant">{t("governance.status_compliant")}</option>
              <option value="partially_compliant">{t("governance.status_partially")}</option>
              <option value="non_compliant">{t("governance.status_non_compliant")}</option>
              <option value="under_review">{t("governance.status_review")}</option>
            </Select>
          </Field>

          <Field label={`${t("governance.achieved")} (%)`} required>
            <Input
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
              className="font-mono font-bold tabular-nums"
            />
          </Field>

          {standardError && (
            <div className="p-3 rounded-control bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {standardError}
            </div>
          )}

          <Field label={tr("رفع ملف الدليل الرسمي (PDF / صورة / Word / Excel)", "Upload Official Evidence File")}>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xlsx"
              onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-ink-soft file:me-3 file:py-1.5 file:px-3 file:rounded-control file:border file:border-line file:text-xs file:font-semibold file:bg-surface-muted file:text-ink hover:file:bg-surface cursor-pointer"
            />
            {evidenceFile && (
              <span className="text-2xs text-emerald-700 font-semibold mt-1 block">
                {tr(`الملف المختار: ${evidenceFile.name}`, `Selected: ${evidenceFile.name}`)}
              </span>
            )}
          </Field>

          <Field label={tr("أو رابط الدليل (اختياري)", "Or Evidence URL (optional)")}>
            <Input
              type="text"
              dir="ltr"
              value={standardForm.evidence_path}
              onChange={(e) => setStandardForm({ ...standardForm, evidence_path: e.target.value })}
              className="font-mono"
            />
          </Field>

          <label className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={standardForm.lock}
              onChange={(e) => setStandardForm({ ...standardForm, lock: e.target.checked })}
              className="rounded border-line text-brand"
            />
            <span>{tr("اعتماد وقفل التقييم نهائياً (لا يمكن تعديله بعد القفل)", "Approve & lock evaluation permanently")}</span>
          </label>
        </form>
      </Drawer>

      {/* DRAWER: Schedule New Governance Meeting */}
      <Drawer
        open={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        title={t("governance.schedule_meeting")}
        className="max-w-2xl"
        footer={
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              form={MEETING_SCHEDULE_FORM_ID}
              disabled={submittingMeeting}
              className="flex-1"
            >
              {submittingMeeting ? t("common.loading") : t("governance.schedule_meeting")}
            </Button>
            <Button variant="secondary" onClick={() => setIsScheduleModalOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={MEETING_SCHEDULE_FORM_ID} onSubmit={handleScheduleMeeting} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("governance.meeting_type")} required>
              <Select
                value={meetingForm.meeting_type}
                onChange={(e) => setMeetingForm({ ...meetingForm, meeting_type: e.target.value })}
              >
                <option value="board">{t("governance.type_board")}</option>
                <option value="general_assembly_regular">
                  {t("governance.type_general_regular")}
                </option>
                <option value="general_assembly_extraordinary">
                  {t("governance.type_general_extraordinary")}
                </option>
                <option value="executive_committee">{t("governance.type_executive")}</option>
              </Select>
            </Field>
            <Field label={t("governance.meeting_title_label")} required>
              <Input
                type="text"
                required
                value={meetingForm.meeting_title}
                onChange={(e) => setMeetingForm({ ...meetingForm, meeting_title: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={t("governance.meeting_date")} required>
              <Input
                type="date"
                required
                value={meetingForm.meeting_date}
                onChange={(e) => setMeetingForm({ ...meetingForm, meeting_date: e.target.value })}
                className="font-mono"
              />
            </Field>
            <Field label={t("governance.start_time")}>
              <Input
                type="time"
                value={meetingForm.start_time}
                onChange={(e) => setMeetingForm({ ...meetingForm, start_time: e.target.value })}
                className="font-mono"
              />
            </Field>
            <Field label={`${t("governance.quorum")} (%)`}>
              <Input
                type="number"
                min="1"
                max="100"
                value={meetingForm.quorum_required}
                onChange={(e) =>
                  setMeetingForm({ ...meetingForm, quorum_required: Number(e.target.value) })
                }
                className="font-mono tabular-nums"
              />
            </Field>
          </div>

          <Field label={t("governance.location")} required>
            <Input
              type="text"
              required
              value={meetingForm.location}
              onChange={(e) => setMeetingForm({ ...meetingForm, location: e.target.value })}
            />
          </Field>

          {/* Invited Council Attendees */}
          <div className="space-y-2 pt-2 border-t border-line">
            <span className="block text-xs font-semibold text-ink-soft">
              {t("governance.select_attendees")} ({councilUsers.length})
            </span>
            <div className="max-h-40 overflow-y-auto p-2 bg-surface-muted/60 border border-line rounded-control space-y-1">
              {councilUsers.length === 0 ? (
                <p className="text-2xs text-ink-muted py-3 text-center">
                  {tr("لا يوجد أعضاء مسجلون", "No council members available")}
                </p>
              ) : (
                councilUsers.map((u) => {
                  const isSelected = meetingForm.attendee_ids.includes(u.id);
                  return (
                    <label
                      key={u.id}
                      className="flex items-center justify-between p-2 rounded-control hover:bg-surface transition-colors cursor-pointer text-xs"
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
                          className="rounded border-line-strong text-brand focus:ring-brand/20"
                        />
                        <span className="font-medium text-ink">{u.name}</span>
                      </div>
                      <span className="text-2xs text-ink-muted font-mono">{u.email}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* Dynamic Agenda Items / Resolutions Builder */}
          <div className="space-y-3 pt-2 border-t border-line">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-soft">
                {t("governance.agenda_resolutions")}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setMeetingForm({
                    ...meetingForm,
                    resolutions: [
                      ...meetingForm.resolutions,
                      { title: "", description: "", voting_type: "majority" },
                    ],
                  });
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t("governance.add_agenda_item")}</span>
              </Button>
            </div>

            <div className="space-y-3">
              {meetingForm.resolutions.map((res, idx) => (
                <div
                  key={idx}
                  className="p-3.5 bg-surface-muted/50 border border-line rounded-card space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xs font-mono font-bold text-ink-muted">
                      {tr(`بند #${idx + 1}`, `Item #${idx + 1}`)}
                    </span>
                    {meetingForm.resolutions.length > 1 && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setMeetingForm({
                            ...meetingForm,
                            resolutions: meetingForm.resolutions.filter((_, i) => i !== idx),
                          });
                        }}
                        aria-label={tr("حذف البند", "Remove item")}
                        className="h-7 w-7 text-danger hover:bg-danger-soft"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                  <Field label={t("governance.agenda_item_title")} required>
                    <Input
                      type="text"
                      required
                      value={res.title}
                      onChange={(e) => {
                        const updated = meetingForm.resolutions.map((item, i) =>
                          i === idx ? { ...item, title: e.target.value } : item
                        );
                        setMeetingForm({ ...meetingForm, resolutions: updated });
                      }}
                    />
                  </Field>
                  <Field label={t("governance.agenda_item_desc")} required>
                    <Textarea
                      required
                      rows={2}
                      value={res.description}
                      onChange={(e) => {
                        const updated = meetingForm.resolutions.map((item, i) =>
                          i === idx ? { ...item, description: e.target.value } : item
                        );
                        setMeetingForm({ ...meetingForm, resolutions: updated });
                      }}
                    />
                  </Field>
                </div>
              ))}
            </div>
          </div>
        </form>
      </Drawer>

      {/* DRAWER: Add Resolution to Existing Meeting */}
      <Drawer
        open={isAddResolutionOpen}
        onClose={() => setIsAddResolutionOpen(false)}
        title={t("governance.add_agenda_item")}
        footer={
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              form={RESOLUTION_ADD_FORM_ID}
              disabled={submittingResolution}
              className="flex-1"
            >
              {submittingResolution ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setIsAddResolutionOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={RESOLUTION_ADD_FORM_ID} onSubmit={handleAddResolutionSubmit} className="space-y-4">
          <Field label={t("governance.agenda_item_title")} required>
            <Input
              type="text"
              required
              value={resolutionForm.title}
              onChange={(e) => setResolutionForm({ ...resolutionForm, title: e.target.value })}
            />
          </Field>

          <Field label={t("governance.agenda_item_desc")} required>
            <Textarea
              required
              rows={3}
              value={resolutionForm.description}
              onChange={(e) =>
                setResolutionForm({ ...resolutionForm, description: e.target.value })
              }
            />
          </Field>

          <Field label={tr("آلية التصويت", "Voting rule")}>
            <Select
              value={resolutionForm.voting_type}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "majority" || val === "unanimous") {
                  setResolutionForm({ ...resolutionForm, voting_type: val });
                }
              }}
            >
              <option value="majority">{tr("بالأغلبية", "Majority")}</option>
              <option value="unanimous">{tr("بالإجماع", "Unanimous")}</option>
            </Select>
          </Field>
        </form>
      </Drawer>

      {/* MODAL: Printable Official Certified Board Meeting Minutes */}
      {showMinutesModal && selectedMeetingForMinutes && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-night/40 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={t("governance.minutes_title")}
        >
          <div className="bg-surface rounded-card shadow-pop border border-line max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 print:p-0 print:border-none print:shadow-none print:max-h-none">
            {/* Header / Actions Bar (Hidden on print) */}
            <div className="flex items-center justify-between pb-3 border-b border-line print:hidden">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-brand" />
                <h3 className="text-sm font-bold text-ink">{t("governance.minutes_title")}</h3>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t("governance.print_minutes")}</span>
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setShowMinutesModal(false)}
                  aria-label={tr("إغلاق", "Close")}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Official Minutes Document */}
            <div className="border border-line rounded-card p-6 bg-surface-muted/30 space-y-6">
              {/* Document Letterhead */}
              <div className="flex items-start justify-between border-b border-line pb-4">
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-ink">المملكة العربية السعودية</h4>
                  <p className="text-2xs text-ink-muted">المركز الوطني لتنمية القطاع غير الربحي</p>
                  <h2 className="text-base font-bold text-brand">{t("brand.name")}</h2>
                </div>
                <div className="text-end">
                  <div className="w-16 h-16 border border-line-strong rounded-control flex items-center justify-center bg-surface ms-auto">
                    <QrCode className="w-12 h-12 text-ink" />
                  </div>
                  <span className="text-2xs font-mono text-ink-muted block mt-1">
                    MIN-NCNP-2026-{selectedMeetingForMinutes.id}
                  </span>
                </div>
              </div>

              {/* Title & Meeting Overview */}
              <div className="text-center space-y-1">
                <p className="text-2xs font-semibold text-ink-muted">
                  وثيقة حوكمة رسمية معتمدة
                </p>
                <h3 className="text-lg font-bold text-ink">
                  {t("governance.minutes_title")} ({selectedMeetingForMinutes.meeting_number})
                </h3>
                <p className="text-xs text-ink-soft">{selectedMeetingForMinutes.meeting_title}</p>
              </div>

              {/* Meeting Meta Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface p-3.5 rounded-card border border-line text-xs">
                <div>
                  <span className="text-2xs font-medium text-ink-muted block">
                    {t("governance.meeting_type")}
                  </span>
                  <span className="font-semibold text-ink block mt-0.5">
                    {getMeetingTypeMeta(selectedMeetingForMinutes.meeting_type).label}
                  </span>
                </div>
                <div>
                  <span className="text-2xs font-medium text-ink-muted block">
                    {t("governance.meeting_date")}
                  </span>
                  <span className="font-mono font-bold text-ink block mt-0.5">
                    {selectedMeetingForMinutes.meeting_date}
                  </span>
                </div>
                <div>
                  <span className="text-2xs font-medium text-ink-muted block">
                    {t("governance.location")}
                  </span>
                  <span className="font-medium text-ink-soft block mt-0.5">
                    {selectedMeetingForMinutes.location}
                  </span>
                </div>
                <div>
                  <span className="text-2xs font-medium text-ink-muted block">
                    {t("governance.quorum")}
                  </span>
                  <div className="mt-1">
                    <Badge
                      tone={selectedMeetingForMinutes.quorum_achieved ? "success" : "danger"}
                    >
                      <CheckCircle className="w-3 h-3" />
                      <span>
                        {selectedMeetingForMinutes.quorum_achieved
                          ? t("governance.quorum_achieved")
                          : t("governance.quorum_failed")}
                      </span>
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Opening & Deliberation Statement */}
              <div className="p-3.5 bg-surface rounded-card border border-line text-xs text-ink-soft leading-relaxed space-y-1">
                <span className="font-bold text-ink block text-2xs">وقائع وافتتاح الجلسة:</span>
                <p className="text-2xs text-ink-soft">
                  {selectedMeetingForMinutes.minutes_text ||
                    "عُقد الاجتماع برئاسة رئيس مجلس الإدارة وبحضور أصحاب السعادة أعضاء المجلس المدرجة أسماؤهم وتوقيعاتهم الإلكترونية أدناه. وتحقق المجلس من اكتمال النصاب القانوني لصحة الانعقاد، ثم جرى استعراض جدول الأعمال ومناقشة تقارير الأداء والموازنات، وصدرت عن الاجتماع القرارات الرسمية المعتمدة التالية:"}
                </p>
              </div>

              {/* Approved Resolutions Section */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-ink block">
                  {t("governance.resolutions")} ({selectedMeetingForMinutes.resolutions.length})
                </span>
                <div className="space-y-2.5">
                  {selectedMeetingForMinutes.resolutions.map((res, idx) => {
                    const resStatus = getResolutionStatusMeta(res.status);
                    return (
                      <div
                        key={res.id}
                        className="p-3.5 rounded-card bg-surface border border-line text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-brand text-brand-fg font-mono text-2xs font-bold flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="font-bold text-ink">{res.title}</span>
                            <span className="font-mono text-2xs text-ink-muted">
                              ({res.resolution_number})
                            </span>
                          </div>
                          <Badge tone={resStatus.tone}>{resStatus.label}</Badge>
                        </div>
                        <p className="text-2xs text-ink-soft ps-7 leading-relaxed">
                          {res.description}
                        </p>
                        <div className="ps-7 flex items-center gap-4 text-2xs font-mono text-ink-muted border-t border-line pt-1.5 tabular-nums">
                          <span className="text-success font-bold">
                            {t("governance.votes_for")}: {res.votes_for}
                          </span>
                          <span className="text-danger">
                            {t("governance.votes_against")}: {res.votes_against}
                          </span>
                          <span>
                            {t("governance.votes_abstain")}: {res.abstentions}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Digital Signatures Matrix */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-ink block">
                  سجل الحضور والتوقيعات الرقمية ({selectedMeetingForMinutes.attendees.length})
                </span>
                <div className="overflow-x-auto border border-line rounded-card bg-surface">
                  <table className="w-full text-start text-2xs border-collapse">
                    <thead>
                      <tr className="bg-surface-muted/70 border-b border-line text-ink-muted font-semibold">
                        <th className="px-3 py-2 text-start">عضو المجلس</th>
                        <th className="px-3 py-2 text-start">
                          {t("governance.digital_sign_verification")}
                        </th>
                        <th className="px-3 py-2 text-start">توقيت التوقيع</th>
                        <th className="px-3 py-2 text-end">حالة الاعتماد</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {selectedMeetingForMinutes.attendees.map((att) => (
                        <tr key={att.id}>
                          <td className="px-3 py-2 font-bold text-ink">
                            {att.user?.name || tr("عضو مجلس إدارة", "Board member")}
                          </td>
                          <td className="px-3 py-2 font-mono text-ink-muted text-2xs">
                            SIG-NCNP-2026-{att.id}84F
                          </td>
                          <td className="px-3 py-2 font-mono text-ink-muted text-2xs">
                            {att.signed_at || selectedMeetingForMinutes.meeting_date}
                          </td>
                          <td className="px-3 py-2 text-end">
                            <Badge tone={att.signed_digitally ? "success" : "neutral"}>
                              {att.signed_digitally && <CheckCircle className="w-3 h-3" />}
                              <span>
                                {att.signed_digitally
                                  ? t("governance.signed")
                                  : t("governance.not_signed")}
                              </span>
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Regulatory NCNP Compliance Note */}
              <div className="flex items-center gap-2 p-3 bg-success-soft border border-line rounded-card text-success text-xs">
                <CheckCircle className="w-4 h-4 shrink-0" />
                <p className="text-2xs font-medium leading-relaxed">
                  {t("governance.minutes_disclaimer")}
                </p>
              </div>

              {/* Signatures & Seal Block */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-line text-center">
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">
                    {t("governance.board_secretary")}
                  </span>
                  <div className="border-b border-dashed border-line-strong w-24 mx-auto" />
                  <span className="text-2xs text-ink-muted block">تدوين المحضر</span>
                </div>
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">
                    {t("governance.board_chairman")}
                  </span>
                  <div className="border-b border-dashed border-line-strong w-24 mx-auto" />
                  <span className="text-2xs text-ink-muted block">مصادقة واعتماد</span>
                </div>
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">
                    {t("governance.digital_stamp")}
                  </span>
                  <div className="w-14 h-14 border border-line-strong rounded-full mx-auto flex items-center justify-center text-2xs text-success font-semibold bg-success-soft">
                    ختم المجلس
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

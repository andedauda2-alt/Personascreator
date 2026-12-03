import {
  Users,
  Search,
  TrendingUp,
  Star,
  UserPlus,
  Camera,
  PlayCircle,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import SampleDataBanner from "@/components/ui/SampleDataBanner";
import { formatNumber } from "@/lib/demo-data";

interface Creator {
  id: string;
  name: string;
  handle: string;
  platform: "Instagram" | "TikTok" | "YouTube";
  followers: number;
  avgEngagement: number;
  campaignsCompleted: number;
  status: "active" | "pending" | "inactive";
  niche: string;
}

const DEMO_CREATORS: Creator[] = [
  {
    id: "cr-001",
    name: "Amara Okafor",
    handle: "@amaraok",
    platform: "Instagram",
    followers: 142_000,
    avgEngagement: 4.1,
    campaignsCompleted: 3,
    status: "active",
    niche: "Fashion & Beauty",
  },
  {
    id: "cr-002",
    name: "Chidi Eze",
    handle: "@chidieze",
    platform: "TikTok",
    followers: 310_000,
    avgEngagement: 5.8,
    campaignsCompleted: 1,
    status: "active",
    niche: "Lifestyle",
  },
  {
    id: "cr-003",
    name: "Fatima Yusuf",
    handle: "@fatimay",
    platform: "Instagram",
    followers: 88_500,
    avgEngagement: 3.2,
    campaignsCompleted: 2,
    status: "active",
    niche: "Food & Cooking",
  },
  {
    id: "cr-004",
    name: "Emeka Nwosu",
    handle: "@emekan",
    platform: "YouTube",
    followers: 215_000,
    avgEngagement: 2.4,
    campaignsCompleted: 0,
    status: "pending",
    niche: "Tech & Reviews",
  },
];

function PlatformIcon({ platform }: { platform: Creator["platform"] }) {
  if (platform === "Instagram") return <Camera size={14} className="text-pink-500" aria-hidden="true" />;
  if (platform === "YouTube") return <PlayCircle size={14} className="text-red-500" aria-hidden="true" />;
  return <Star size={14} className="text-gray-400" aria-hidden="true" />;
}

function statusBadgeVariant(status: Creator["status"]): "active" | "pending" | "neutral" {
  if (status === "active") return "active";
  if (status === "pending") return "pending";
  return "neutral";
}

function statusLabel(status: Creator["status"]): string {
  return { active: "Active", pending: "Invited", inactive: "Inactive" }[status];
}

export default function CreatorsPage() {
  return (
    <DashboardShell role="brand">
      <PageHeader
        title="Creators"
        subtitle="Influencers you have worked with or invited to campaigns"
        action={
          <Button>
            <UserPlus size={16} aria-hidden="true" />
            Invite creator
          </Button>
        }
      />

      <SampleDataBanner />

      {/* Search / filter bar */}
      <div className="flex items-center gap-3 mb-5">
        <div className="relative flex-1 max-w-sm">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Search creators…"
            className="input-base pl-9"
            aria-label="Search creators"
          />
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total creators", value: DEMO_CREATORS.length, icon: <Users size={16} /> },
          { label: "Active", value: DEMO_CREATORS.filter((c) => c.status === "active").length, icon: <TrendingUp size={16} /> },
          { label: "Total followers", value: formatNumber(DEMO_CREATORS.reduce((a, c) => a + c.followers, 0)), icon: <Star size={16} /> },
          { label: "Avg. engagement", value: `${(DEMO_CREATORS.reduce((a, c) => a + c.avgEngagement, 0) / DEMO_CREATORS.length).toFixed(1)}%`, icon: <TrendingUp size={16} /> },
        ].map((s) => (
          <div key={s.label} className="bg-surface-raised rounded-xl border border-border p-4 shadow-card">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-accent" aria-hidden="true">{s.icon}</span>
              <p className="text-xs font-medium text-text-secondary uppercase tracking-wide">{s.label}</p>
            </div>
            <p className="text-xl font-semibold text-text">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Creators table */}
      <Card padding="none">
        <div className="hidden sm:grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-4 px-5 py-3 text-xs font-medium text-text-tertiary uppercase tracking-wide border-b border-border">
          <span>Creator</span>
          <span>Platform</span>
          <span>Followers</span>
          <span>Avg. engagement</span>
          <span>Status</span>
          <span />
        </div>

        <div className="divide-y divide-border">
          {DEMO_CREATORS.map((creator) => (
            <div
              key={creator.id}
              className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-2 sm:gap-4 items-center px-5 py-3.5 hover:bg-surface-sunken transition-colors"
            >
              {/* Name */}
              <div className="min-w-0">
                <p className="text-sm font-medium text-text">{creator.name}</p>
                <p className="text-xs text-text-tertiary mt-0.5">{creator.handle} · {creator.niche}</p>
              </div>

              {/* Platform */}
              <div className="flex items-center gap-1.5 text-sm text-text-secondary">
                <PlatformIcon platform={creator.platform} />
                {creator.platform}
              </div>

              {/* Followers */}
              <p className="text-sm text-text">{formatNumber(creator.followers)}</p>

              {/* Engagement */}
              <p className="text-sm text-text">{creator.avgEngagement}%</p>

              {/* Status */}
              <Badge variant={statusBadgeVariant(creator.status)} label={statusLabel(creator.status)} />

              {/* Action */}
              <Button variant="secondary" size="sm">View</Button>
            </div>
          ))}
        </div>
      </Card>

      {/* Backend placeholder notice */}
      <div className="mt-6 px-4 py-3 rounded-lg border border-border bg-surface-raised text-sm text-text-secondary">
        <strong className="text-text">Creator directory</strong> — Invite by email is wired to the backend in the invitation module. Search and filtering will query the API when authentication is live.
      </div>
    </DashboardShell>
  );
}

import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { formatBudget } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, Users, Flame, Video, Film, Play } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";

const VIDEO_TYPES = ["全部", "数字人口播", "短视频制作", "品牌宣传片", "AI故事片", "账号批量内容", "梦境/想象成片"];
const DURATIONS = ["全部时长", "60秒以内", "1-3分钟", "3-10分钟", "10分钟以上"];

function VideoTaskCard({ task }: { task: any }) {
  const budget = formatBudget(task);

  return (
    <Link href={`/tasks/${task.id}`}>
      <Card className="hover:shadow-md transition-all cursor-pointer group overflow-hidden">
        {/* Video thumbnail placeholder */}
        <div className="h-36 bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center relative">
          <div className="w-12 h-12 rounded-full bg-white/80 flex items-center justify-center shadow">
            <Play className="h-5 w-5 text-primary ml-0.5" />
          </div>
          {task.isUrgent && (
            <Badge className="badge-danger absolute top-2 left-2 text-xs gap-0.5">
              <Flame className="h-3 w-3" />急单
            </Badge>
          )}
          <Badge className="absolute top-2 right-2 bg-black/60 text-white text-xs border-none">
            {task.videoDuration ?? "时长不限"}
          </Badge>
        </div>
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-2 mb-2">
            <Badge variant="outline" className="badge-info text-xs">{task.videoType ?? task.category}</Badge>
            <span className={`font-bold text-sm whitespace-nowrap ${task.budgetType === 'negotiable' ? 'text-muted-foreground' : 'text-[#FF7A00]'}`}>
              {budget}
            </span>
          </div>
          <h3 className="font-bold text-sm mb-2 group-hover:text-primary transition-colors line-clamp-2 leading-snug">
            {task.title}
          </h3>
          <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{task.deadline}</span>
            <span className="flex items-center gap-1"><Users className="h-3 w-3" />{task.applicationCount}人申请</span>
          </div>
          <div className="flex gap-1 flex-wrap mb-3">
            {task.needScript && <Badge className="badge-default text-[10px] px-1.5">需要脚本</Badge>}
            {task.needVoiceover && <Badge className="badge-default text-[10px] px-1.5">需要配音</Badge>}
            {task.needSubtitle && <Badge className="badge-default text-[10px] px-1.5">需要字幕</Badge>}
            {task.isCommercial && <Badge className="badge-warning text-[10px] px-1.5">商业用途</Badge>}
            {task.allowPhased && <Badge className="badge-info text-[10px] px-1.5">支持分阶段</Badge>}
          </div>
          <div className="flex items-center gap-2 pt-3 border-t">
            <UserAvatar src={task.publisherAvatar} size={20} />
            <span className="text-xs text-muted-foreground">{task.publisherNickname}</span>
            <span className="ml-auto text-xs text-muted-foreground">信用 {task.publisherCreditScore}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export default function VideoTasks() {
  const [videoType, setVideoType] = useState("全部");
  const [duration, setDuration] = useState("全部时长");

  const { data, isLoading } = useQuery({
    queryKey: ["/api/tasks/video", videoType, duration],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (videoType !== "全部") params.set("videoType", videoType);
      if (duration !== "全部时长") params.set("duration", duration);
      const res = await fetch(`/api/tasks/video?${params}`);
      return res.json();
    },
  });

  const tasks = data?.tasks ?? [];
  const total = data?.total ?? 0;

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Video className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-foreground">AI 视频专区</h1>
          </div>
          <p className="text-muted-foreground text-sm">专业 AI 视频创作需求聚集地，Sora / Runway / Kling / HeyGen</p>
        </div>
        <Link href="/publish">
          <Button className="bg-[#1677FF] text-white border-none hidden md:flex hover:bg-[#1677FF]/90">+ 发布视频需求</Button>
        </Link>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-4 mb-8 p-4 bg-blue-50 rounded-xl border border-blue-100">
        <div className="text-center">
          <div className="text-2xl font-bold text-primary">{total}+</div>
          <div className="text-xs text-muted-foreground">视频需求</div>
        </div>
        <div className="text-center border-x border-blue-200">
          <div className="text-2xl font-bold text-[#FF7A00]">￥500+</div>
          <div className="text-xs text-muted-foreground">平均单价</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-[#52C41A]">96%</div>
          <div className="text-xs text-muted-foreground">按时交付</div>
        </div>
      </div>

      {/* Video type filter */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
        {VIDEO_TYPES.map(t => (
          <button
            key={t}
            onClick={() => setVideoType(t)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors border ${
              videoType === t
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background border-border text-muted-foreground hover:border-primary/50"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Duration filter */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
        {DURATIONS.map(d => (
          <button
            key={d}
            onClick={() => setDuration(d)}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors border ${
              duration === d
                ? "bg-accent text-accent-foreground border-accent-foreground/20"
                : "bg-background border-border text-muted-foreground hover:border-primary/30"
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-36 w-full rounded-t-lg rounded-b-none" />
              <CardContent className="p-4 space-y-2">
                <Skeleton className="h-4 w-24" /><Skeleton className="h-5 w-full" /><Skeleton className="h-4 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Film className="mx-auto h-12 w-12 mb-4 opacity-30" />
          <p className="text-lg font-medium mb-2">暂无相关视频需求</p>
          <Link href="/publish"><Button className="bg-[#1677FF] text-white border-none mt-4 hover:bg-[#1677FF]/90">发布视频需求</Button></Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {tasks.map((task: any) => <VideoTaskCard key={task.id} task={task} />)}
        </div>
      )}
    </div>
  );
}

import { useState } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth";
import { Heart, Bookmark, MessageCircle, ArrowLeft, Send, EyeOff, Trash2, Eye } from "lucide-react";
import { ContactButton } from "@/components/ContactButton";
import { FollowButton } from "@/components/FollowButton";
import { ReportDialog } from "@/components/ReportDialog";
import { MediaThumb } from "@/components/MediaThumb";

export default function CircleDetail() {
  const { id } = useParams();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [comment, setComment] = useState("");
  const [replyTo, setReplyTo] = useState<{ parentId: number; nickname: string } | null>(null);
  const postId = Number(id);

  const { data: post, isLoading } = useQuery<any>({
    queryKey: [`/api/circle/posts/${postId}`],
    queryFn: async () => {
      const r = await fetch(`/api/circle/posts/${postId}`, { credentials: "include" });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("加载失败");
      return r.json();
    },
    enabled: Number.isInteger(postId),
  });

  const { data: comments = [] } = useQuery<any[]>({
    queryKey: [`/api/circle/posts/${postId}/comments`],
    queryFn: async () => {
      const r = await fetch(`/api/circle/posts/${postId}/comments`);
      return r.ok ? r.json() : [];
    },
    enabled: Number.isInteger(postId),
  });

  const requireLogin = () => { if (!user) navigate(`/login?next=/circle/${postId}`); return !!user; };

  const likeM = useMutation({
    mutationFn: async () => (await fetch(`/api/circle/posts/${postId}/like`, { method: "POST", credentials: "include" })).json(),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/circle/posts/${postId}`] }),
  });
  const favM = useMutation({
    mutationFn: async () => (await fetch(`/api/circle/posts/${postId}/favorite`, { method: "POST", credentials: "include" })).json(),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/circle/posts/${postId}`] }),
  });
  const isOwner = !!user && post && (post as any).userId === user.id;
  const isAdmin = !!user && (user.role === "admin" || user.role === "super_admin");
  const canModerate = isOwner || isAdmin;

  const patchM = useMutation({
    mutationFn: async (action: "delete" | "hide" | "unhide") => {
      const r = await fetch(`/api/circle/posts/${postId}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "操作失败");
      return { action, ...j };
    },
    onSuccess: (data) => {
      if (data.action === "delete") navigate("/circle");
      else qc.invalidateQueries({ queryKey: [`/api/circle/posts/${postId}`] });
    },
    onError: (e: any) => alert(e.message),
  });

  const onDelete = () => { if (confirm("确认删除这条帖子？删除后将不再展示。")) patchM.mutate("delete"); };
  const onHide = () => { if (confirm("隐藏后普通用户看不到，可以再次操作恢复。确认隐藏？")) patchM.mutate("hide"); };
  const onUnhide = () => patchM.mutate("unhide");

  const commentM = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/circle/posts/${postId}/comments`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: comment.trim(), parentId: replyTo?.parentId ?? null }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "发表失败");
      return j;
    },
    onSuccess: () => {
      setComment("");
      setReplyTo(null);
      qc.invalidateQueries({ queryKey: [`/api/circle/posts/${postId}/comments`] });
      qc.invalidateQueries({ queryKey: [`/api/circle/posts/${postId}`] });
    },
    onError: (e: any) => alert(e?.message || "发表失败"),
  });

  const deleteCommentM = useMutation({
    mutationFn: async (cid: number) => {
      const r = await fetch(`/api/circle/comments/${cid}`, { method: "DELETE", credentials: "include" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error ?? "删除失败");
      return j;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/circle/posts/${postId}/comments`] });
      qc.invalidateQueries({ queryKey: [`/api/circle/posts/${postId}`] });
    },
    onError: (e: any) => alert(e?.message || "删除失败"),
  });

  if (!Number.isInteger(postId)) return <div className="max-w-2xl mx-auto p-6 text-sm text-muted-foreground">无效的帖子 ID</div>;
  if (isLoading) return <div className="max-w-2xl mx-auto p-4 space-y-3"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-32 w-full" /></div>;
  if (!post) {
    return (
      <div className="max-w-2xl mx-auto p-6 text-center space-y-3">
        <p className="text-muted-foreground">帖子不存在或已下架</p>
        <Link href="/circle" className="text-primary hover:underline text-sm">← 返回圈子</Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <button onClick={() => navigate("/circle")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />返回圈子
      </button>

      <Card>
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            {post.isOfficial && <Badge className="badge-info text-[10px]">官方</Badge>}
            {post.isPinned && <Badge className="badge-warning text-[10px]">置顶</Badge>}
            {post.isHot && <Badge className="badge-danger text-[10px]">热门</Badge>}
            {post.isHidden && !post.hiddenByAdmin && <Badge className="badge-default text-[10px]">已隐藏（仅管理员/作者可见）</Badge>}
            {post.hiddenByAdmin && <Badge className="badge-danger text-[10px]">已被平台隐藏</Badge>}
            <span className="text-[11px] text-muted-foreground">#{post.channel}</span>
          </div>
          {post.hiddenByAdmin && (
            <div className="border border-[#FFD21E] bg-[#FFFBE6] rounded-lg p-3 text-xs text-[#874D00]">
              该内容已被平台隐藏{post.hiddenReason ? `（原因：${post.hiddenReason}）` : ""}，如有疑问请联系客服。
            </div>
          )}
          <h1 className="text-xl font-bold">{post.title}</h1>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs text-muted-foreground">
              {post.userId
                ? <Link href={`/profile/${post.userId}`} className="hover:underline hover:text-foreground">{post.author}</Link>
                : post.author
              } · {new Date(post.createdAt).toLocaleString("zh-CN")}
            </p>
            {post.userId && !post.isOfficial && (!user || user.id !== post.userId) && (
              <div className="flex items-center gap-1.5">
                <FollowButton targetUserId={post.userId} isOfficial={!!post.isOfficial} size="sm" />
                <ContactButton targetUserId={post.userId} size="sm" variant="outline" label="私信作者" />
                <ReportDialog targetType="circle_post" targetId={post.id} buttonLabel="举报帖子" buttonClassName="text-muted-foreground gap-1 h-7 text-xs" />
                <ReportDialog targetType="user" targetId={post.userId} buttonLabel="举报作者" buttonClassName="text-muted-foreground gap-1 h-7 text-xs" />
              </div>
            )}
          </div>
          {canModerate && (
            <div className="flex gap-2 pt-1">
              {post.isHidden ? (
                (post.hiddenByAdmin && !isAdmin) ? (
                  <span className="text-xs px-3 py-1.5 rounded-lg border bg-muted text-muted-foreground cursor-not-allowed">平台隐藏，作者无法恢复</span>
                ) : (
                  <button onClick={onUnhide} disabled={patchM.isPending} className="text-xs px-3 py-1.5 rounded-lg border hover:bg-muted flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" />恢复显示
                  </button>
                )
              ) : (
                <button onClick={onHide} disabled={patchM.isPending} className="text-xs px-3 py-1.5 rounded-lg border hover:bg-muted flex items-center gap-1">
                  <EyeOff className="h-3.5 w-3.5" />{isOwner && !isAdmin ? "隐藏我的帖子" : "隐藏"}
                </button>
              )}
              <button onClick={onDelete} disabled={patchM.isPending} className="text-xs px-3 py-1.5 rounded-lg border border-[#FF4D4F]/40 text-[#FF4D4F] hover:bg-[#FFF1F0] flex items-center gap-1">
                <Trash2 className="h-3.5 w-3.5" />删除
              </button>
            </div>
          )}
          <div className="text-sm whitespace-pre-wrap leading-relaxed">{post.content}</div>
          {(post as any).media?.length > 0 && <MediaThumb items={(post as any).media} />}
          {post.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-2">
              {post.tags.map((t: string) => <span key={t} className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">#{t}</span>)}
            </div>
          )}

          <div className="flex items-center gap-3 pt-3 border-t">
            <button
              onClick={() => requireLogin() && likeM.mutate()}
              disabled={likeM.isPending}
              className={`flex items-center gap-1 text-sm px-3 py-1.5 rounded-lg border transition ${post.liked ? "text-[#FF4D4F] border-[#FF4D4F]/40 bg-[#FFF1F0]" : "hover:bg-muted"}`}
            >
              <Heart className={`h-4 w-4 ${post.liked ? "fill-current" : ""}`} />{post.likeCount}
            </button>
            <button
              onClick={() => requireLogin() && favM.mutate()}
              disabled={favM.isPending}
              className={`flex items-center gap-1 text-sm px-3 py-1.5 rounded-lg border transition ${post.favorited ? "text-[#FF7A00] border-[#FF7A00]/40 bg-[#FFF7E6]" : "hover:bg-muted"}`}
            >
              <Bookmark className={`h-4 w-4 ${post.favorited ? "fill-current" : ""}`} />{post.favoriteCount}
            </button>
            <span className="flex items-center gap-1 text-sm px-3 py-1.5 text-muted-foreground">
              <MessageCircle className="h-4 w-4" />{post.commentCount}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 space-y-3">
          <h2 className="font-semibold text-sm">评论 {comments.length}</h2>
          {user ? (
            <div className="space-y-1.5">
              {replyTo && (
                <div className="text-[11px] text-muted-foreground flex items-center gap-2">
                  <span>回复 <span className="text-[#1677FF]">@{replyTo.nickname}</span></span>
                  <button onClick={() => setReplyTo(null)} className="hover:text-foreground">取消</button>
                </div>
              )}
              <div className="flex gap-2">
                <textarea
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  placeholder={replyTo ? `回复 @${replyTo.nickname}…（1-500 字）` : "说点什么……（1-500 字）"}
                  rows={2}
                  maxLength={500}
                  className="flex-1 px-3 py-2 border rounded-lg text-sm resize-none"
                />
                <button
                  onClick={() => commentM.mutate()}
                  disabled={!comment.trim() || commentM.isPending}
                  className="px-3 py-2 rounded-lg text-white text-sm disabled:opacity-40 self-stretch"
                  style={{ background: "#1677FF" }}
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              <Link href={`/login?next=/circle/${postId}`} className="text-primary hover:underline">登录</Link> 后参与讨论
            </p>
          )}

          {comments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">还没有评论，来抢沙发</p>
          ) : (() => {
            // 平铺成「顶层 + 其回复」组：parentId=null 为顶层；其余按 parentId 归属
            const top = comments.filter((c: any) => !c.parentId);
            const childrenByParent = new Map<number, any[]>();
            for (const c of comments) {
              if (c.parentId) {
                const arr = childrenByParent.get(c.parentId) ?? [];
                arr.push(c);
                childrenByParent.set(c.parentId, arr);
              }
            }
            for (const arr of childrenByParent.values()) {
              arr.sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
            }
            const canDel = (c: any) => !!user && (user.id === c.userId || isAdmin);
            return top.map((c: any) => {
              const kids = childrenByParent.get(c.id) ?? [];
              return (
                <div key={c.id} className="border-t pt-3 first:border-t-0 first:pt-0 space-y-2">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium">
                        {c.userId
                          ? <Link href={`/profile/${c.userId}`} className="hover:underline hover:text-foreground">{c.author}</Link>
                          : c.author}
                      </span>
                      <span className="text-[11px] text-muted-foreground">{new Date(c.createdAt).toLocaleString("zh-CN")}</span>
                    </div>
                    <p className="text-sm whitespace-pre-wrap">{c.content}</p>
                    <div className="flex items-center gap-3 mt-1 text-[11px] text-muted-foreground">
                      {user && user.id !== c.userId && (
                        <button onClick={() => setReplyTo({ parentId: c.id, nickname: c.author })} className="text-[#1677FF] hover:underline">回复</button>
                      )}
                      {canDel(c) && (
                        <button onClick={() => { if (confirm("确认删除这条评论？")) deleteCommentM.mutate(c.id); }} className="hover:text-[#FF4D4F]">删除</button>
                      )}
                    </div>
                  </div>
                  {kids.length > 0 && (
                    <div className="pl-3 border-l-2 border-gray-200 space-y-2">
                      {kids.map((k: any) => (
                        <div key={k.id}>
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-xs">
                              <span className="font-medium">
                                {k.userId
                                  ? <Link href={`/profile/${k.userId}`} className="hover:underline hover:text-foreground">{k.author}</Link>
                                  : k.author}
                              </span>
                              {k.replyToNickname && k.replyToNickname !== c.author && (
                                <span className="text-muted-foreground"> 回复 <span className="text-[#1677FF]">@{k.replyToNickname}</span></span>
                              )}
                            </span>
                            <span className="text-[11px] text-muted-foreground">{new Date(k.createdAt).toLocaleString("zh-CN")}</span>
                          </div>
                          <p className="text-sm whitespace-pre-wrap">{k.content}</p>
                          <div className="flex items-center gap-3 mt-1 text-[11px] text-muted-foreground">
                            {user && user.id !== k.userId && (
                              <button onClick={() => setReplyTo({ parentId: c.id, nickname: k.author })} className="text-[#1677FF] hover:underline">回复</button>
                            )}
                            {canDel(k) && (
                              <button onClick={() => { if (confirm("确认删除这条评论？")) deleteCommentM.mutate(k.id); }} className="hover:text-[#FF4D4F]">删除</button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            });
          })()}
        </CardContent>
      </Card>
    </div>
  );
}

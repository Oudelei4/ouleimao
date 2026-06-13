import { useState, useEffect, useRef, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/UserAvatar";
import { useToast } from "@/hooks/use-toast";
import { ChevronLeft, Camera, MapPin, Loader2 } from "lucide-react";
import { MobileHeader } from "@/components/MobileHeader";
import { CustomTagsInput } from "@/components/CustomTagsInput";
import { CHINA_PROVINCE_CITIES } from "@/lib/china-province-cities";

const ACCEPT_STATUS_OPTIONS = [
  { v: "open", label: "开放接单", color: "bg-[#52C41A] text-white" },
  { v: "limited", label: "有限接单", color: "bg-amber-500 text-white" },
  { v: "busy", label: "暂不接单", color: "bg-muted text-muted-foreground" },
];

const ROLE_INTENT_CHIPS = [
  { v: "需求方", label: "需求方", desc: "我发布 AI 需求" },
  { v: "服务方", label: "服务方", desc: "我提供 AI 服务" },
  { v: "两者都是", label: "两者都是", desc: "既发需求也接单" },
];

const ABILITY_DIRECTION_TAGS = [
  "AI内容创作",
  "AI视频/图像",
  "AI文案营销",
  "AI工具/自动化",
  "网站/小程序",
  "表格/数据整理",
  "客服/私域运营",
  "需求拆解/AI顾问",
];

const MAX_TAGS = 12;

const GENDER_OPTIONS = [
  { v: "男", label: "男" },
  { v: "女", label: "女" },
  { v: "undisclosed", label: "不方便透露" },
];

function HandleEditor({ current, onSaved }: { current?: string; onSaved: () => void }) {
  const [val, setVal] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  return (
    <div className="mt-2 space-y-2">
      <Input value={val} onChange={e => setVal(e.target.value.toLowerCase().slice(0, 20))} placeholder="例如 jd_xiaohong" />
      <Button size="sm" disabled={busy || val === current || !/^[a-z0-9_]{4,20}$/.test(val)} onClick={async () => {
        setBusy(true);
        try {
          const r = await fetch("/api/users/me/handle", {
            method: "PATCH", credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ handle: val }),
          });
          const j = await r.json();
          if (!r.ok) throw new Error(j.error || "保存失败");
          toast({ title: "接单号已更新", description: `@${j.handle}` });
          onSaved();
        } catch (e: any) {
          toast({ title: "保存失败", description: e.message, variant: "destructive" });
        } finally { setBusy(false); }
      }}>{busy ? "保存中..." : "保存接单号"}</Button>
    </div>
  );
}

export default function EditProfile() {
  const { user, loading, refresh } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();

  useEffect(() => {
    if (!loading && !user) navigate("/login?next=/my/edit");
  }, [user, loading, navigate]);

  const { data: profile } = useQuery({
    queryKey: ["/api/users/me"],
    queryFn: async () => {
      const r = await fetch("/api/users/me", { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
    enabled: !!user,
  });

  const [nickname, setNickname] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [aiTools, setAiTools] = useState<string[]>([]);
  const [userRoleIntent, setUserRoleIntent] = useState<string>("暂不选择");
  const [location, setLocation] = useState("");
  const [gender, setGender] = useState<string>("undisclosed");
  const [acceptStatus, setAcceptStatus] = useState("open");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarData, setAvatarData] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  // ── 省市联动：从 location 字符串推导当前省份和可选城市列表 ─────────────────
  const { locProvince, locCity, cityList } = useMemo(() => {
    const trimmed = location.trim();
    const dashIdx = trimmed.indexOf("-");
    const prov = dashIdx >= 0 ? trimmed.slice(0, dashIdx) : trimmed;
    const city = dashIdx >= 0 ? trimmed.slice(dashIdx + 1) : "";
    const list = CHINA_PROVINCE_CITIES[prov] ?? [];
    return { locProvince: list.length > 0 ? prov : "", locCity: city, cityList: list };
  }, [location]);

  // 显示城市下拉：有省份数据 且 (没有城市 或 城市不在数据内表示还未选定)
  const showCityPicker = locProvince.length > 0 && cityList.length > 1;

  useEffect(() => {
    if (profile) {
      setNickname(profile.nickname ?? "");
      setBio(profile.bio ?? "");
      setSkills(profile.skills ?? []);
      setAiTools(profile.aiTools ?? []);
      setUserRoleIntent(profile.userRoleIntent ?? "暂不选择");
      setLocation(profile.location ?? "");
      setGender(profile.gender ?? "undisclosed");
      setAcceptStatus(profile.acceptStatus ?? "open");
    }
  }, [profile]);

  const toggleTag = (arr: string[], setArr: (v: string[]) => void, tag: string) => {
    setArr(arr.includes(tag) ? arr.filter(t => t !== tag) : [...arr, tag]);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast({ title: "图片需小于 5MB", variant: "destructive" }); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const data = reader.result as string;
      setAvatarPreview(data);
      setAvatarData(data);
    };
    reader.readAsDataURL(f);
  };

  const handleAutoLocate = () => {
    if (!navigator.geolocation) {
      toast({ title: "当前浏览器不支持定位", variant: "destructive" });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&accept-language=zh`,
            { headers: { "User-Agent": "ouleimao-platform/1.0" } }
          );
          if (!res.ok) throw new Error("地址解析失败");
          const data = await res.json();
          const addr = data.address ?? {};

          // 省份：Nominatim 的 state 字段
          const province = addr.state || "";

          // 地级市：必须以"市"结尾才算真正的市；以"区/县"结尾的值不能当城市
          const isCityLevel = (v: string) => typeof v === "string" && v.endsWith("市");
          const city = [addr.city, addr.municipality].find(isCityLevel) || "";

          // 非市级区域：区/县/街道/乡/镇/新区等都不能作为 city 使用
          // isCityLevel 已保证 city 必须以"市"结尾；此处检测 subcity 是为了决定是否提示用户补城市
          const isSubCity = (v: string | undefined) =>
            typeof v === "string" && v.length > 0 &&
            (v.endsWith("区") || v.endsWith("县") || v.endsWith("街道") ||
             v.endsWith("乡") || v.endsWith("镇") || v.endsWith("新区"));
          // 只要任一字段是 subcity 级别，就视为"有区县/街道但无市"
          const hasSubCity = [addr.county, addr.district, addr.suburb, addr.city, addr.town]
            .some(isSubCity);

          const DIRECT_PREFIXES = ["北京", "上海", "天津", "重庆"];
          const isDirect = DIRECT_PREFIXES.some(p => province.startsWith(p));

          let loc = "";

          if (isDirect) {
            // A. 直辖市 → 直辖市-直辖市
            const name = province.endsWith("市") ? province : `${province}市`;
            loc = `${name}-${name}`;
          } else if (province && city) {
            // B. 省-市（city 必须以"市"结尾，isCityLevel 已保证）
            loc = `${province}-${city}`;
          } else if (!province && city) {
            // D. 只拿到市（无省）
            loc = city;
          } else if (province && hasSubCity && !city) {
            // C. 有省有区县/街道但无地级市 → 只填省份，显示城市下拉
            loc = province;
          } else if (province) {
            // F. 只拿到省（无任何下级信息）→ 允许输出省份
            loc = province;
          }
          // E. 什么都拿不到：loc 仍为 ""

          if (loc) {
            setLocation(loc);
            toast({ title: "定位成功", description: `已填入：${loc}` });
          } else {
            toast({ title: "定位结果不完整", description: "请手动填写所在地，例如：广东省-深圳市" });
          }
        } catch {
          toast({ title: "地址解析失败", description: "定位已获取，请手动填写城市", variant: "destructive" });
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setLocating(false);
        const msg = err.code === 1 ? "已拒绝定位权限，请在浏览器设置中允许" :
                    err.code === 2 ? "无法获取位置信息" : "定位超时，请重试";
        toast({ title: "定位失败", description: msg, variant: "destructive" });
      },
      { timeout: 10000 }
    );
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const body: any = {
        nickname: nickname.trim(), bio: bio.trim(), skills, aiTools,
        userRoleIntent, location: location.trim(), gender, acceptStatus,
      };
      if (avatarData) body.avatar = avatarData;
      const r = await fetch("/api/users/me", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        throw new Error(e.error ?? "保存失败");
      }
      return r.json();
    },
    onSuccess: async () => {
      await refresh();
      qc.invalidateQueries({ queryKey: ["/api/users/me"] });
      toast({ title: "资料已保存" });
      navigate("/my");
    },
    onError: (e: any) => toast({ title: "保存失败", description: e.message, variant: "destructive" }),
  });

  if (loading) return null;

  return (
    <>
    <MobileHeader title="编辑资料" back="/my" />
    <div className="container mx-auto px-4 py-5 max-w-xl pb-32 md:pb-32">
      <div className="hidden md:flex items-center gap-3 mb-5">
        <Link href="/my" className="text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-lg font-bold flex-1">编辑资料</h1>
        <Button
          size="sm"
          className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90"
          disabled={mutation.isPending || !nickname.trim()}
          onClick={() => mutation.mutate()}>
          {mutation.isPending ? "保存中..." : "保存"}
        </Button>
      </div>

      <div className="space-y-4">
        {/* Avatar */}
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <label className="relative cursor-pointer group">
              <UserAvatar src={avatarPreview ?? profile?.avatar} size={64} />
              <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                <Camera className="h-5 w-5 text-white" />
              </div>
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleAvatarChange} />
            </label>
            <div className="flex-1">
              <div className="text-sm font-medium mb-1">头像</div>
              <div className="text-xs text-muted-foreground">点击头像换图，支持 PNG/JPG/WebP，不超过 5MB</div>
              {avatarPreview && <div className="text-xs text-[#52C41A] mt-1">已选择新头像，保存后生效</div>}
            </div>
          </CardContent>
        </Card>

        {/* 昵称 */}
        <Card>
          <CardHeader><CardTitle className="text-sm">昵称 *</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <Input
              value={nickname}
              onChange={e => setNickname(e.target.value.slice(0, 32))}
              placeholder="最长 32 个字"
              className="text-base"
            />
            <div className="text-[11px] text-muted-foreground mt-1.5">{nickname.length}/32</div>
          </CardContent>
        </Card>

        {/* 接单号 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">接单号</CardTitle>
            <p className="text-xs text-muted-foreground">每位用户唯一，可作为名片公开联系标识。仅允许 4-20 位小写字母、数字、下划线。</p>
          </CardHeader>
          <CardContent className="pt-0 space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-base font-mono text-[#1677FF]">@{(profile as any)?.handle ?? "—"}</span>
            </div>
            <details className="text-[11px] text-muted-foreground">
              <summary className="cursor-pointer text-[#FF7A00]">修改接单号（请慎重，将作为公开标识）</summary>
              <HandleEditor current={(profile as any)?.handle} onSaved={() => qc.invalidateQueries({ queryKey: ["/api/users/me"] })} />
            </details>
          </CardContent>
        </Card>

        {/* 个人简介 */}
        <Card>
          <CardHeader><CardTitle className="text-sm">个人简介</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <Textarea
              value={bio}
              onChange={e => setBio(e.target.value.slice(0, 200))}
              placeholder="介绍你自己、擅长的事、工作风格……"
              rows={4}
              className="resize-none"
            />
            <div className="text-[11px] text-muted-foreground mt-1.5">{bio.length}/200</div>
          </CardContent>
        </Card>

        {/* 所在地 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">所在地</CardTitle>
            <p className="text-xs text-muted-foreground">会展示在你的主页上，方便本地商家需求方找到你</p>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            {/* 输入框 + 自动定位 */}
            <div className="flex gap-2">
              <Input
                value={location}
                onChange={e => setLocation(e.target.value.slice(0, 50))}
                placeholder="例如：广东省-深圳市，也可只填广东省"
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 gap-1"
                disabled={locating}
                onClick={handleAutoLocate}>
                {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MapPin className="h-3.5 w-3.5" />}
                {locating ? "定位中..." : "自动定位"}
              </Button>
            </div>

            {/* 城市下拉：当 location 匹配到省份时展示 */}
            {showCityPicker && (
              <div className="border rounded-xl p-3 bg-[#F7F8FA] space-y-2">
                <div className="text-xs text-muted-foreground font-medium">
                  {locProvince} · 选择城市
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
                  {cityList.map(city => {
                    const isSelected = locCity === city;
                    return (
                      <button
                        key={city}
                        type="button"
                        onClick={() => setLocation(`${locProvince}-${city}`)}
                        className={`px-2.5 py-1 rounded-full text-xs border transition-all ${
                          isSelected
                            ? "bg-[#1677FF] text-white border-[#1677FF]"
                            : "bg-white text-gray-700 border-gray-200 hover:border-[#1677FF] hover:text-[#1677FF]"
                        }`}
                      >
                        {city}
                      </button>
                    );
                  })}
                </div>
                {locCity && (
                  <div className="text-xs text-[#1677FF]">
                    已选：{locProvince}-{locCity}
                  </div>
                )}
              </div>
            )}

            <div className="text-[10px] text-muted-foreground">
              输入省份名（如"广东省"）可显示城市选择；点击"自动定位"需要授权浏览器定位权限
            </div>
          </CardContent>
        </Card>

        {/* 性别 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">性别</CardTitle>
            <p className="text-xs text-muted-foreground">非强制填写，如选"不方便透露"则不对外展示</p>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex gap-2">
              {GENDER_OPTIONS.map(o => (
                <button
                  key={o.v}
                  onClick={() => setGender(o.v)}
                  className={`flex-1 py-2 rounded-xl text-sm font-medium border-2 transition-all ${
                    gender === o.v
                      ? "border-[#1677FF] bg-[#F0F7FF] text-[#1677FF]"
                      : "border-border text-muted-foreground bg-background hover:border-[#1677FF]/40"
                  }`}>
                  {o.label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 能力标签（统一：定位 + 服务方向 + 内容能力 + 常用工具） */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">能力标签</CardTitle>
            <p className="text-xs text-muted-foreground">选了之后会出现在你的主页，帮助平台匹配和买家找到你</p>
          </CardHeader>
          <CardContent className="pt-0 space-y-4">

            {/* 你的定位 */}
            <div>
              <div className="text-[11px] font-medium text-muted-foreground mb-2">你的定位</div>
              <div className="flex flex-wrap gap-2">
                {ROLE_INTENT_CHIPS.map(o => (
                  <button
                    key={o.v}
                    onClick={() => setUserRoleIntent(userRoleIntent === o.v ? "暂不选择" : o.v)}
                    className={`px-3 py-1.5 rounded-full text-xs border-2 transition-all ${
                      userRoleIntent === o.v
                        ? "border-[#1677FF] bg-[#F0F7FF] text-[#1677FF] font-medium"
                        : "border-border text-muted-foreground hover:border-[#1677FF]/40"
                    }`}>
                    {o.label}
                    {o.desc && <span className="text-[10px] opacity-70 ml-1">· {o.desc}</span>}
                  </button>
                ))}
              </div>
            </div>

            {/* 8 个大方向标签 */}
            <div>
              <div className="text-[11px] font-medium text-muted-foreground mb-2">
                服务方向 <span className="font-normal opacity-60">（可多选，最多 {MAX_TAGS} 个）</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {ABILITY_DIRECTION_TAGS.map(tag => {
                  const selected = aiTools.includes(tag);
                  const atMax = aiTools.length >= MAX_TAGS;
                  return (
                    <button
                      key={tag}
                      onClick={() => {
                        if (selected) {
                          setAiTools(aiTools.filter(t => t !== tag));
                        } else if (!atMax) {
                          setAiTools([...aiTools, tag]);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs border-2 transition-all ${
                        selected
                          ? "border-transparent text-[#1F1F1F] font-medium"
                          : atMax
                            ? "border-border text-muted-foreground opacity-40 cursor-not-allowed"
                            : "border-border text-muted-foreground hover:border-primary/40"
                      }`}
                      style={selected ? { background: "#FFD21E" } : {}}>
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 自定义标签 */}
            <div>
              <div className="text-[11px] font-medium text-muted-foreground mb-1.5">
                自定义标签 <span className="font-normal opacity-60">（例如：剪映、Dify、长视频制作）</span>
              </div>
              <CustomTagsInput
                value={aiTools.filter(t => !ABILITY_DIRECTION_TAGS.includes(t))}
                max={Math.max(0, MAX_TAGS - aiTools.filter(t => ABILITY_DIRECTION_TAGS.includes(t)).length)}
                placeholder="添加自定义标签，例如：剪映、Dify、Excel、小红书、长视频制作"
                onChange={custom => {
                  const presets = aiTools.filter(t => ABILITY_DIRECTION_TAGS.includes(t));
                  setAiTools([...presets, ...custom]);
                }} />
            </div>
          </CardContent>
        </Card>

        {/* 接单状态 */}
        <Card>
          <CardHeader><CardTitle className="text-sm">接单状态</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="flex gap-2">
              {ACCEPT_STATUS_OPTIONS.map(o => (
                <button
                  key={o.v}
                  onClick={() => setAcceptStatus(o.v)}
                  className={`flex-1 py-2 rounded-xl text-sm font-medium border-2 transition-all ${
                    acceptStatus === o.v ? `${o.color} border-transparent` : "border-border text-muted-foreground bg-background"
                  }`}>
                  {o.label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 底部保存 */}
        <Button
          className="w-full h-12 text-base font-bold border-none"
          style={{ background: "#1677FF", color: "#fff" }}
          disabled={mutation.isPending || !nickname.trim()}
          onClick={() => mutation.mutate()}>
          {mutation.isPending ? "保存中..." : "保存资料"}
        </Button>
        <div className="text-center text-xs text-muted-foreground pb-4">
          邮箱注册可通过邮箱验证码找回密码
        </div>
      </div>
    </div>
    </>
  );
}

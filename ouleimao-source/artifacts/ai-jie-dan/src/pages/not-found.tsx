import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Compass, Home as HomeIcon } from "lucide-react";
import { APP_VERSION_LABEL } from "@/lib/version";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] w-full flex items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md">
        <CardContent className="pt-8 pb-6 text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#FFF9D6] flex items-center justify-center mb-4">
            <Compass className="h-8 w-8 text-[#FF7A00]" />
          </div>
          <h1 className="text-xl font-bold mb-2">页面走丢了</h1>
          <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
            你访问的页面不存在，可能链接有误或已被下架。
            <br />
            <span className="text-xs">当前为 {APP_VERSION_LABEL}，部分功能仍在搭建中。</span>
          </p>
          <div className="flex gap-3 justify-center">
            <Link href="/">
              <Button className="btn-orange border-none gap-1">
                <HomeIcon className="h-4 w-4" />
                回首页
              </Button>
            </Link>
            <Link href="/support">
              <Button variant="outline">联系客服</Button>
            </Link>
          </div>
          <div className="mt-5 pt-5 border-t flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <Link href="/tasks" className="hover:text-foreground">需求大厅</Link>
            <Link href="/circle" className="hover:text-foreground">圈子</Link>
            <Link href="/creators" className="hover:text-foreground">找创作者</Link>
            <Link href="/beta" className="hover:text-foreground">平台说明</Link>
            <Link href="/rules" className="hover:text-foreground">平台规则</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

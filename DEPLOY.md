# 信大通部署与重建

## 运行条件

快递功能无需申请密钥、购买额度、设置环境变量或连接电脑。Android 端独立运行。自动识别需要用户在应用和 Android 系统中分别开启，短信应用通知另行选择。未授权仍可手填、复制单号和打开官网。网页版没有读取其他应用通知的权限。

桌面应用使用 Node 24。GET /api/calendar 读取南信大公开校历，缓存一小时。GET /api/carriers 提供快递 100 公开承运商表，缓存一天。无运单查询端点。Windows 读取校历需要 Python 3、Playwright 和 Edge，可用 python -m pip install playwright -i https://pypi.tuna.tsinghua.edu.cn/simple 安装 Playwright。静态托管不附带这两个本机接口。请勿直接公开本机服务。

## 重建 Web 应用

已验证 Node.js 24.20、npm、Windows。仓库提供依赖锁文件与测试，首次运行需生成 dist，无需数据库。源码目录中执行以下命令。

```powershell
npm.cmd ci --registry=https://registry.npmmirror.com
npm.cmd test
npm.cmd run build
node serve.mjs
```

浏览器访问 http://127.0.0.1:18329/ 。Windows 构建后也可双击 start.vbs。服务只监听本机，空闲一小时后退出。不同端口的浏览器数据相互隔离。

开发模式使用 `npm.cmd run dev -- --host 127.0.0.1`。更改代码后重建 dist，重新打开所有窗口以激活新的离线缓存。Vite 可能提示 lucide-react 的 use client 指令在构建时忽略，客户端单页应用不依赖服务端组件。

## iOS 与其他移动浏览器

将 dist 内全部文件原样部署在独立域名根目录，启用有效 TLS 证书。可用现有静态服务，无需在服务器安装 Node。确保 .js 以 JavaScript 类型、.webmanifest 以 application/manifest+json、.svg 以 image/svg+xml 返回。为 /、index.html、sw.js 设置 Cache-Control 为 no-cache。资源名称带哈希，可长期缓存。避免部署在已有其他应用的同源目录。仅部署 dist，无需公开源码或测试样本。

首次在线打开后等待离线缓存完成。在新版 Safari 中选择添加到主屏幕，在 Chrome 中可安装网页应用。摄像头需要安全上下文。网页缺少 Android 包启动与本地闹钟桥接。未配置推送服务器，网页关闭时不会唤醒。iOS 原生发布仍需 macOS、Xcode、签名与实机验证。

## Android

本次使用 JDK 21、Android SDK Platform 36、Build Tools 36.0.0。JAVA_HOME、ANDROID_HOME 和 PATH 需能找到 javac、jar 及 SDK。打包脚本直接调用 SDK 编译、对齐与签名工具，无需额外 Gradle 下载。在 Windows 安装 npm 依赖并创建 Android 默认调试证书后运行以下命令。

```powershell
npm.cmd run build
npm.cmd run android
adb install -r android/NUIST-Connect.apk
```

缺少默认调试证书时，可在 Android Studio 创建一个本地调试项目并运行一次，生成标准 .android/debug.keystore。源码和安装包不含私钥。更换机器签名不匹配时不要直接卸载有数据的版本。正式发布需改用持久保管的独立发布证书，启用版本递增、受控签名与商店合规审查。脚本中的公开 Android 默认调试口令仅用于开发签名。

包名 life.nuistconnect.app。声明网络、相机与通知权限。ParcelListener 只允许系统通过 BIND_NOTIFICATION_LISTENER_SERVICE 绑定，未申请读取、接收或发送短信权限。Android 13 及以上系统可能限制侧载应用使用通知访问权。若系统不允许，请改用手动粘贴。主页面从受限本机资源域加载，外链交给系统，WebView 不持有第三方会话。Android 16 使用系统返回回调。为兼容较旧系统保留 onBackPressed。离线资源用 jar 打入 APK，保持子目录分隔符为 /。

## 真实服务上线前

按接入报告确认主体、数据范围、用户同意与退出机制。涉及密钥、验证手机号、接收物流事件和服务端回调时另建受控后端，按用户和授权范围隔离。本版只在本地整理取件信息，无公开托管。侧载测试版无需购买或申请商业 API。

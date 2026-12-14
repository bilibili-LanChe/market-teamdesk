import Cocoa
import WebKit
import PDFKit
import ImageIO
import UniformTypeIdentifiers

final class App: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    var window: NSWindow!
    var view: WKWebView!
    var process: Process?
    var pipeIn = Pipe(), pipeOut = Pipe()
    var buffer = Data()
    var busy = false, ending = false
    var startupError = ""
    let resources = Bundle.main.resourceURL!
    let home = FileManager.default.homeDirectoryForCurrentUser
    lazy var root = home.appendingPathComponent("Library/Application Support/电商工作群")
    let queue = DispatchQueue(label:"local.market.in")
    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        menus()
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        cfg.userContentController.add(self,name:"market")
        view = WKWebView(frame:.zero, configuration:cfg)
        view.navigationDelegate = self
        view.allowsBackForwardNavigationGestures = false
        let screen = NSScreen.main?.visibleFrame.size ?? NSSize(width:1280,height:860)
        window = NSWindow(contentRect:NSRect(x:0,y:0,width:min(1216,screen.width-50),height:min(824,screen.height-42)),
                          styleMask:[.titled,.closable,.resizable,.miniaturizable,.fullSizeContentView],backing:.buffered,defer:false)
        window.minSize = NSSize(width:875,height:600)
        window.title = "电商工作群"
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.titlebarSeparatorStyle = .none
        window.isMovableByWindowBackground = true
        window.appearance = NSAppearance(named:.aqua)
        window.isReleasedWhenClosed = false
        window.contentView = view
        window.center()
        window.setFrameAutosaveName("MarketMain")
        start()
        let web = resources.appendingPathComponent("web")
        view.loadFileURL(web.appendingPathComponent("index.html"),allowingReadAccessTo:web)
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps:true)
    }
    func applicationShouldHandleReopen(_ sender:NSApplication, hasVisibleWindows flag:Bool) -> Bool {
        if !flag {window.makeKeyAndOrderFront(nil)}
        return true
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool { false }
    func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply {
        if busy {
            let alert = NSAlert()
            alert.messageText = "还有成员在工作"
            alert.informativeText = "退出会中断本轮。重新打开后可以继续未完成的步骤。"
            alert.addButton(withTitle:"继续工作")
            alert.addButton(withTitle:"停止并退出")
            if alert.runModal() == .alertFirstButtonReturn {return .terminateCancel}
        }
        ending=true
        try? pipeIn.fileHandleForWriting.close()
        return .terminateNow
    }
    func menus(){
        let bar = NSMenu()
        func menu(_ name:String)->NSMenu {
            let item=NSMenuItem();bar.addItem(item);let m=NSMenu(title:name);item.submenu=m;return m
        }
        let app=menu("电商工作群")
        app.addItem(withTitle:"关于电商工作群",action:#selector(NSApplication.orderFrontStandardAboutPanel(_:)),keyEquivalent:"")
        app.addItem(.separator())
        app.addItem(withTitle:"隐藏电商工作群",action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
        app.addItem(withTitle:"退出电商工作群",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        let file=menu("群聊")
        file.addItem(withTitle:"新建群聊",action:#selector(newChat),keyEquivalent:"n").target=self
        file.addItem(withTitle:"关闭窗口",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        let edit=menu("编辑")
        for (label,selector,key) in [("撤销","undo:","z"),("重做","redo:","Z"),("剪切","cut:","x"),("复制","copy:","c"),("粘贴","paste:","v"),("全选","selectAll:","a")] {
            edit.addItem(withTitle:label,action:Selector(selector),keyEquivalent:key)
        }
        let win=menu("窗口")
        win.addItem(withTitle:"最小化",action:#selector(NSWindow.performMiniaturize(_:)),keyEquivalent:"m")
        win.addItem(withTitle:"缩放",action:#selector(NSWindow.performZoom(_:)),keyEquivalent:"")
        NSApp.mainMenu=bar
    }
    @objc func newChat(){send(["type":"new"])}
    func start(){
        let nodes = [home.path+"/.local/node/bin/node","/Applications/ChatGPT.app/Contents/Resources/node","/opt/homebrew/bin/node","/usr/local/bin/node"]
        guard let node=nodes.first(where:FileManager.default.isExecutableFile(atPath:)) else {startupError="没有找到 Node.js 运行环境。";return}
        let p=Process(); process=p
        p.executableURL=URL(fileURLWithPath:node)
        p.arguments=[resources.appendingPathComponent("service.mjs").path]
        p.currentDirectoryURL=resources
        p.standardInput=pipeIn;p.standardOutput=pipeOut
        p.terminationHandler={ [weak self] _ in
            DispatchQueue.main.async {
                guard let a=self,!a.ending else {return}
                a.startupError="后台进程已停止，请退出后重新打开电商工作群。"
                a.display(["type":"fatal","message":a.startupError])
            }
        }
        pipeOut.fileHandleForReading.readabilityHandler={ [weak self] fh in
            let data=fh.availableData
            guard !data.isEmpty else {fh.readabilityHandler=nil;return}
            DispatchQueue.main.async {self?.receive(data)}
        }
        do{try p.run()}catch{startupError=error.localizedDescription}
    }
    func send(_ m:[String:Any]){
        guard process?.isRunning == true, var data=try? JSONSerialization.data(withJSONObject:m) else {
            display(["type":"fatal","message":startupError]);return
        }
        data.append(10)
        let fh=pipeIn.fileHandleForWriting, payload=data
        queue.async {try? fh.write(contentsOf:payload)}
    }
    func receive(_ data:Data){
        buffer.append(data)
        while let end=buffer.firstIndex(of:10){
            let line=buffer[..<end];buffer.removeSubrange(...end)
            guard var m=(try? JSONSerialization.jsonObject(with:line)) as? [String:Any] else {continue}
            if var state=m["state"] as? [String:Any] {
                busy=state["busy"] as? Bool ?? false
                if var current=state["current"] as? [String:Any], var rounds=current["rounds"] as? [[String:Any]]{
                    for i in rounds.indices.suffix(24){
                        guard let folder=rounds[i]["folder"] as? String, !folder.contains("/"),
                              var tasks=rounds[i]["tasks"] as? [[String:Any]] else {continue}
                        for j in tasks.indices {
                            guard let name=(tasks[j]["images"] as? [String])?.first,!name.contains("/") else{continue}
                            let file=root.appendingPathComponent("交付成果").appendingPathComponent(folder).appendingPathComponent(name)
                            if let preview=preview(file){tasks[j]["preview"]=preview}
                        }
                        rounds[i]["tasks"]=tasks
                        let extra=root.appendingPathComponent("交付成果").appendingPathComponent(folder).appendingPathComponent("补充配图.png")
                        if FileManager.default.fileExists(atPath:extra.path),let photo=preview(extra){rounds[i]["preview"]=photo}
                    }
                    current["rounds"]=rounds; state["current"]=current; m["state"]=state
                }
            }
            if m["type"] as? String=="reveal",let path=m["path"] as? String {
                let dir=URL(fileURLWithPath:path).standardizedFileURL
                let base=root.appendingPathComponent("交付成果").path
                if dir.path==base || dir.path.hasPrefix(base+"/"){ NSWorkspace.shared.open(dir) }
            }else{display(m)}
        }
    }
    let previews=NSCache<NSString,NSString>()
    func preview(_ file:URL)->String?{
        let base=root.appendingPathComponent("交付成果").resolvingSymlinksInPath().path+"/"
        guard file.resolvingSymlinksInPath().path.hasPrefix(base) else{return nil}
        let key=file.path as NSString
        if let cached=previews.object(forKey:key){return cached as String}
        guard let original=CGImageSourceCreateWithURL(file as CFURL,nil),
              let image=CGImageSourceCreateThumbnailAtIndex(original,0,[
                kCGImageSourceCreateThumbnailFromImageAlways:true,
                kCGImageSourceCreateThumbnailWithTransform:true,
                kCGImageSourceThumbnailMaxPixelSize:600
              ] as CFDictionary),
              let jpeg=NSBitmapImageRep(cgImage:image).representation(using:.jpeg,properties:[.compressionFactor:0.83])
        else{return nil}
        let out=jpeg.base64EncodedString()
        previews.countLimit=28;previews.setObject(out as NSString,forKey:key)
        return out
    }
    func display(_ m:[String:Any]){
        view.callAsyncJavaScript("window.receive(message)",arguments:["message":m],in:nil,in:.page,completionHandler:nil)
    }
    func webView(_ webView:WKWebView,decidePolicyFor a:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
        if let url=a.request.url,url.isFileURL,url.standardizedFileURL.path==resources.appendingPathComponent("web/index.html").path {
            decisionHandler(.allow)
        }else{
            if a.navigationType == .linkActivated,let u=a.request.url,["https","http"].contains(u.scheme ?? ""){NSWorkspace.shared.open(u)}
            decisionHandler(.cancel)
        }
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){webView.reload()}
    func userContentController(_ u:WKUserContentController,didReceive message:WKScriptMessage){
        guard message.frameInfo.isMainFrame,let m=message.body as? [String:Any],let type=m["type"] as? String else{return}
        switch type{
        case "copy":
            if let s=m["text"] as? String {NSPasteboard.general.clearContents();NSPasteboard.general.setString(s,forType:.string)}
        case "pick":pick(m["room"] as? String ?? "")
        case "drag":
            if let event=NSApp.currentEvent,event.type == .leftMouseDown {window.performDrag(with:event)}
        default:send(m)
        }
    }
    func pick(_ room:String){
        let panel=NSOpenPanel()
        panel.allowedContentTypes=[.png,.jpeg,.webP,.plainText,.commaSeparatedText,.pdf,UTType(filenameExtension:"md")!]
        panel.allowsMultipleSelection=true
        panel.message="最多 5 份。图片上限 12 MB，文本与 PDF 正文每份最多 12,000 字。"
        panel.beginSheetModal(for:window){[weak self] res in
            guard res == .OK,let a=self else{return}
            let dir=a.root.appendingPathComponent("附件")
            do {
                try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
                var items=[[String:String]]()
                if panel.urls.count>5 {throw Problem("单次最多选择 5 份附件。")}
                for url in panel.urls{
                    var ext=url.pathExtension.lowercased()
                    guard ["png","jpg","jpeg","webp","txt","csv","md","pdf"].contains(ext) else{throw Problem("请使用 PNG、JPG、WebP、TXT、MD、CSV 或 PDF。")}
                    let size=(try url.resourceValues(forKeys:[.fileSizeKey])).fileSize ?? 0
                    if size>12*1024*1024 {throw Problem("文件超过 12 MB。")}
                    var data=try Data(contentsOf:url)
                    if ["txt","csv","md","pdf"].contains(ext){
                        let body=ext=="pdf" ? PDFDocument(data:data)?.string : String(data:data,encoding:.utf8)
                        guard let s=body,!s.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else{throw Problem("无法读取正文，请使用可选中文字的 PDF 或 UTF-8 文本。")}
                        guard s.count<=12000 else{throw Problem("正文超过 12,000 字，请选择相关段落再发送。")}
                        if ext=="pdf"{ext="txt"}
                        data=Data(s.utf8)
                    }
                    let key=UUID().uuidString+"."+ext
                    try data.write(to:dir.appendingPathComponent(key),options:.atomic)
                    items.append(["name":url.lastPathComponent,"key":key])
                }
                a.display(["type":"picked","room":room,"files":items])
            }catch{a.display(["type":"error","message":error.localizedDescription])}
        }
    }
}
struct Problem:LocalizedError{
    var msg:String
    init(_ msg:String){self.msg=msg}
    var errorDescription:String?{msg}
}
let app=NSApplication.shared
let delegate=App()
app.delegate=delegate
app.run()

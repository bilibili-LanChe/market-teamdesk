import Cocoa
let dir=URL(fileURLWithPath:CommandLine.arguments[1])
for (n,s) in [(16,1),(16,2),(32,1),(32,2),(128,1),(128,2),(256,1),(256,2),(512,1),(512,2)]{
    let w=n*s
    let b=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:w,pixelsHigh:w,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
    NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:b)
    let ctx=NSGraphicsContext.current!.cgContext
    ctx.scaleBy(x:CGFloat(w)/64,y:CGFloat(w)/64)
    let tile=NSBezierPath(roundedRect:NSRect(x:5,y:5,width:54,height:54),xRadius:13,yRadius:13)
    NSGraphicsContext.saveGraphicsState()
    ctx.setShadow(offset:CGSize(width:0,height:-1.4),blur:2,color:NSColor.black.withAlphaComponent(0.27).cgColor)
    NSColor.blue.setFill();tile.fill()
    NSGraphicsContext.restoreGraphicsState()
    NSGradient(starting:NSColor(srgbRed:0.52,green:0.45,blue:1,alpha:1),ending:NSColor(srgbRed:0.31,green:0.23,blue:0.86,alpha:1))!.draw(in:tile,angle:-90)
    NSColor.white.setFill();NSColor.white.setStroke()
    let handle=NSBezierPath()
    handle.appendArc(withCenter:NSPoint(x:32,y:40),radius:8,startAngle:0,endAngle:180)
    handle.lineWidth=3;handle.stroke()
    let bag=NSBezierPath(roundedRect:NSRect(x:15,y:18,width:34,height:23),xRadius:5,yRadius:5);bag.fill()
    let tail=NSBezierPath();tail.move(to:NSPoint(x:22,y:20));tail.line(to:NSPoint(x:22,y:13));tail.line(to:NSPoint(x:33,y:20));tail.fill()
    NSColor(srgbRed:0.39,green:0.32,blue:0.91,alpha:1).setStroke()
    let smile=NSBezierPath();smile.move(to:NSPoint(x:25,y:31));smile.curve(to:NSPoint(x:39,y:31),controlPoint1:NSPoint(x:28,y:24),controlPoint2:NSPoint(x:36,y:24));smile.lineWidth=3.2;smile.lineCapStyle = .round;smile.stroke()
    let filename="icon_\(n)x\(n)"+(s==2 ? "@2x" : "")+".png"
    try b.representation(using:.png,properties:[:])!.write(to:dir.appendingPathComponent(filename))
}

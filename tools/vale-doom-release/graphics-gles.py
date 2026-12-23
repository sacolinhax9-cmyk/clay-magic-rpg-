"""Compile/link exact shipped GLSL using native headless EGL / GLES (Mesa)."""
import ctypes as C, os, pathlib, re
os.environ.setdefault("EGL_PLATFORM","surfaceless")
src=pathlib.Path(__file__).resolve().parents[2]/"vale-doom/src"
egl=C.CDLL("libEGL.so.1"); gl=C.CDLL("libGLESv2.so.2")
p=C.c_void_p; i=C.c_int; u=C.c_uint
def f(lib,n,result,args):
 v=getattr(lib,n);v.restype=result;v.argtypes=args;return v
d=f(egl,"eglGetDisplay",p,[p])(None)
assert d and f(egl,"eglInitialize",u,[p,C.POINTER(i),C.POINTER(i)])(d,None,None)
attrs=(i*13)(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
cfg=p();n=i();assert f(egl,"eglChooseConfig",u,[p,C.POINTER(i),C.POINTER(p),i,C.POINTER(i)])(d,attrs,C.byref(cfg),1,C.byref(n)) and n.value
surf=f(egl,"eglCreatePbufferSurface",p,[p,p,C.POINTER(i)])(d,cfg,(i*5)(0x3057,64,0x3056,64,0x3038))
ctx=f(egl,"eglCreateContext",p,[p,p,p,C.POINTER(i)])(d,cfg,None,(i*3)(0x3098,2,0x3038))
assert f(egl,"eglMakeCurrent",u,[p,p,p,p])(d,surf,surf,ctx)
print(f(gl,"glGetString",C.c_char_p,[u])(0x1f01).decode())
def shader(kind,source):
 sid=f(gl,"glCreateShader",u,[u])(kind)
 st=C.c_char_p(source.encode())
 f(gl,"glShaderSource",None,[u,i,C.POINTER(C.c_char_p),C.POINTER(i)])(sid,1,C.byref(st),None)
 f(gl,"glCompileShader",None,[u])(sid)
 status=i();f(gl,"glGetShaderiv",None,[u,u,C.POINTER(i)])(sid,0x8b81,C.byref(status))
 buf=C.create_string_buffer(10000);f(gl,"glGetShaderInfoLog",None,[u,i,C.POINTER(i),C.c_char_p])(sid,len(buf),None,buf)
 assert status.value,buf.value.decode();return sid
def link(label,v,s):
 vert=shader(0x8b31,v);frag=shader(0x8b30,s)
 prog=f(gl,"glCreateProgram",u,[])()
 for j in [vert,frag]:f(gl,"glAttachShader",None,[u,u])(prog,j)
 f(gl,"glLinkProgram",None,[u])(prog)
 status=i();f(gl,"glGetProgramiv",None,[u,u,C.POINTER(i)])(prog,0x8b82,C.byref(status))
 buf=C.create_string_buffer(10000);f(gl,"glGetProgramInfoLog",None,[u,i,C.POINTER(i),C.c_char_p])(prog,len(buf),None,buf)
 assert status.value,buf.value.decode();print(label,"GLES shaders compiled and linked")
def get(path,name):
 txt=(src/path).read_text();return re.search(r"\b"+name+r"\s*=\s*`([\s\S]*?)`;",txt).group(1)
w=get("locomotion.js","waistShader")
link("World, hero, trees",get("gl.js","VERT_SRC").replace("${waistShader}",w),get("gl.js","FRAG_SRC"))
link("Grass",get("vale-bosque-capim.mjs","CAPIM_VS"),get("vale-bosque-capim.mjs","CAPIM_FS"))

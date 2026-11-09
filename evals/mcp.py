#!/usr/bin/env python3
"""Tiny MCP client (2026-07-28) for evals. Usage:
  python3 mcp.py list                      -> tool names, descriptions, input schemas
  python3 mcp.py call TOOL '{"arg":1}'     -> tool result (structuredContent JSON)
Every call is logged to log_$EVAL_AGENT.jsonl."""
import json,sys,urllib.request,os,time
URL=os.environ.get("MCP_URL","https://sleeper-mcp-server.theory-of-mars.workers.dev/mcp")
def rpc(method,params):
    body={"jsonrpc":"2.0","id":1,"method":method,"params":{**params,"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}
    h={"Content-Type":"application/json","Accept":"application/json, text/event-stream","User-Agent":"Mozilla/5.0","MCP-Protocol-Version":"2026-07-28","Mcp-Method":method}
    if "name" in params: h["Mcp-Name"]=params["name"]
    try: return json.load(urllib.request.urlopen(urllib.request.Request(URL,data=json.dumps(body).encode(),headers=h),timeout=90))
    except urllib.error.HTTPError as e: return json.loads(e.read() or b"{}")
if sys.argv[1]=="list":
    for t in rpc("tools/list",{})["result"]["tools"]: print(json.dumps({"name":t["name"],"description":t["description"],"input":t["inputSchema"]["properties"],"required":t["inputSchema"]["required"]}))
else:
    name=sys.argv[2]; args=json.loads(sys.argv[3]) if len(sys.argv)>3 else {}
    r=rpc("tools/call",{"name":name,"arguments":args})
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)),f"log_{os.environ.get('EVAL_AGENT','x')}.jsonl"),"a") as f: f.write(json.dumps({"t":time.time(),"tool":name,"args":args})+"\n")
    res=r.get("result") or r
    out=res.get("structuredContent") if isinstance(res,dict) and "structuredContent" in res else res.get("content",res) if isinstance(res,dict) else res
    s=json.dumps(out); print(s if len(s)<60000 else s[:60000]+" ...[truncated; use limit/filters]")

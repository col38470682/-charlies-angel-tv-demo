

// Attribution of the public country catalogue.
(()=>{
  const previous=cloudflare_entry_default.fetch.bind(cloudflare_entry_default);
  cloudflare_entry_default.fetch=async function(request,env,ctx){
    const response=await previous(request,env,ctx);
    if(request.method!=='GET'||new URL(request.url).pathname!=='/studio/pays-drapeaux.json'||!response.ok)return response;
    const data=await response.json();
    data.sources={"maps":"Natural Earth 1:50m Admin 0 countries, public domain; simplified outlines, de facto boundaries; not official political representation.","flags":"flag-icons, MIT; vector originals or compact raster derivatives.","license":"The MIT License (MIT)\n\nCopyright (c) 2013 Panayiotis Lipiridis\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of\nthis software and associated documentation files (the \"Software\"), to deal in\nthe Software without restriction, including without limitation the rights to\nuse, copy, modify, merge, publish, distribute, sublicense, and/or sell copies\nof the Software, and to permit persons to whom the Software is furnished to do\nso, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n"};
    const headers=new Headers(response.headers);headers.delete('content-length');headers.delete('content-encoding');headers.delete('etag');
    return new Response(JSON.stringify(data),{status:response.status,headers});
  };
})();

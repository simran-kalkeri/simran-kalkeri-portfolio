"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ArrowRight, ChartColumnIncreasing, CodeXml, MessageCircle, X, Send, ChevronDown, Plus, Minus, BookOpen, LoaderCircle, Layers, Cpu } from "lucide-react";
import { profile, projects, skillGroups, repositoryUrl, sourceUrl, type Project } from "../lib/portfolio-data";
import { usePageReveal } from "../lib/use-page-reveal";

type Source = { id: string; title: string; url: string };
type ChatResponse = { answer: string; error?: string; sources?: Source[]; mode?: string; notice?: string };
type Message = { id: string; role: "user" | "assistant"; text: string; sources?: Source[]; mode?: string; notice?: string };
type Filter = "featured" | "all" | "software" | "hardware";

function ProjectVisual({ project }: { project: Project }) {
  if (project.visual === "reconciliation") return <div className="project-visual reconciliation-visual" aria-hidden="true">
    <div className="reconciliation-screen">
      <div className="screen-top"><span className="mini-logo"><Layers size={14} />Reconcile</span><span>Pipeline overview</span></div>
      <div className="reconciliation-layout">
        <div className="record-column"><span className="diagram-label">Ledger</span>{[76,54,88,65].map((n,i)=><div className="record" key={i}><i/><span style={{width:n+"%"}}/></div>)}</div>
        <div className="matching-node"><Layers size={26}/><span>Match</span></div>
        <div className="record-column"><span className="diagram-label">Settlements</span>{[65,84,58,76].map((n,i)=><div className="record" key={i}><i/><span style={{width:n+"%"}}/></div>)}</div>
      </div>
      <div className="pipeline-states"><span>Exact matches</span><span>Review exceptions</span><span>Daily reports</span></div>
    </div>
  </div>;
  if (project.visual === "helmet") return <div className="project-visual helmet-visual" aria-hidden="true">
    <div className="circuit-label">A connected safety system</div><div className="helmet-map">
      <div className="circuit-path horizontal"/><div className="circuit-path vertical"/>
      <div className="chip"><Cpu size={42} strokeWidth={1.3}/><span>ESP32</span></div>
      <span className="circuit-node node-top">MPU6050<small>Motion sensing</small></span>
      <span className="circuit-node node-left">MQTT<small>Communication</small></span>
      <span className="circuit-node node-right">Alerts<small>Response</small></span>
      <span className="circuit-node node-bottom">Dashboard<small>Monitoring</small></span>
    </div>
  </div>;
  const maps = {
    modernizer:{title:"A thoughtful change, one step at a time.",stages:["Plan","Propose","Review","Verify"]},
    pipeline:{title:"Diagnose. Learn. Try again.",stages:["Detect","Train","Evaluate","Repair"]},
    search:{title:"Imperfect query. Useful results.",stages:["Parse","Index","Match","Rank"]},
    inventory:{title:"A clearer view of what’s in stock.",stages:["Products","Quantity","Validate","Update"]},
  };
  const diagram=maps[project.visual];
  return <div className={"project-visual process-visual "+project.visual+"-visual"} aria-hidden="true"><span className="process-title">{diagram.title}</span><div className="process-stages">{diagram.stages.map(s=><span key={s}>{s}</span>)}</div><span className="process-foot">A look at the approach</span></div>;
}

export default function Portfolio() {
  usePageReveal();
  const [filter,setFilter]=useState<Filter>("featured");
  const [track,setTrack]=useState("All");
  const [selectedProject,setSelectedProject]=useState<Project|null>(null);
  const [expandedSkill,setExpandedSkill]=useState<number|null>(null);
  const [chatOpen,setChatOpen]=useState(false);
  const [headerHidden,setHeaderHidden]=useState(false);
  const [question,setQuestion]=useState("");
  const [loading,setLoading]=useState(false);
  const [messages,setMessages]=useState<Message[]>([{id:"welcome",role:"assistant",text:"Hi! I can help you explore Simran’s projects and the technologies behind them. What would you like to know?"}]);
  const projectDialog=useRef<HTMLDialogElement>(null);
  const chatInput=useRef<HTMLTextAreaElement>(null);
  const chatLauncher=useRef<HTMLButtonElement>(null);
  const chatEnd=useRef<HTMLDivElement>(null);
  const lastProjectTrigger=useRef<HTMLElement|null>(null);
  const busy=useRef(false);
  const hadChatOpen=useRef(false);
  useEffect(()=>{
    let lastY=Math.max(0,window.scrollY);
    let direction=0;
    let directionStart=lastY;
    let frame=0;
    const updateHeader=()=>{
      frame=0;
      const currentY=Math.max(0,window.scrollY);
      const delta=currentY-lastY;
      if(currentY<=120){
        setHeaderHidden(false);
        direction=0;
        directionStart=currentY;
      }else if(delta!==0){
        const nextDirection=delta>0?1:-1;
        if(nextDirection!==direction){direction=nextDirection;directionStart=lastY;}
        if(Math.abs(currentY-directionStart)>=12){
          setHeaderHidden(direction>0);
          directionStart=currentY;
        }
      }
      lastY=currentY;
    };
    const onScroll=()=>{if(!frame)frame=window.requestAnimationFrame(updateHeader);};
    window.addEventListener("scroll",onScroll,{passive:true});
    return()=>{window.removeEventListener("scroll",onScroll);window.cancelAnimationFrame(frame);};
  },[]);
  useEffect(()=>{
    const dialog=projectDialog.current;
    if(selectedProject&&dialog&&!dialog.open){lastProjectTrigger.current=document.activeElement as HTMLElement;dialog.showModal();document.body.style.overflow="hidden";}
    else if(!selectedProject&&dialog?.open){dialog.close();document.body.style.overflow="";lastProjectTrigger.current?.focus();}
    return()=>{document.body.style.overflow="";};
  },[selectedProject]);
  useEffect(()=>{
    if(chatOpen){hadChatOpen.current=true;chatInput.current?.focus();}
    else if(hadChatOpen.current){chatLauncher.current?.focus();hadChatOpen.current=false;}
    const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"&&chatOpen&&!projectDialog.current?.open)setChatOpen(false);};
    document.addEventListener("keydown",escape);return()=>document.removeEventListener("keydown",escape);
  },[chatOpen]);
  useEffect(()=>{if(chatOpen)chatEnd.current?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"nearest"});},[messages,loading,chatOpen]);
  function closeChat(){setChatOpen(false);}
  async function ask(value:string){
    const text=value.trim();if(!text||busy.current||text.length>1000)return;
    busy.current=true;setLoading(true);setQuestion("");
    const history=messages.filter(m=>m.role==="user").slice(-4).map(m=>m.text);
    setMessages(old=>[...old,{id:crypto.randomUUID(),role:"user",text}]);
    try{
      const response=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:text,history}),signal:AbortSignal.timeout(20_000)});
      const result=await response.json() as ChatResponse;
      setMessages(old=>[...old,{id:crypto.randomUUID(),role:"assistant",text:response.ok?result.answer:(result.error||"The guide is temporarily unavailable. You can still explore the project links."),sources:response.ok?result.sources:[],mode:result.mode,notice:result.notice}]);
    }catch{setMessages(old=>[...old,{id:crypto.randomUUID(),role:"assistant",text:"The guide couldn’t connect just now. Please try again, or explore the project documentation."}]);}
    finally{busy.current=false;setLoading(false);}
  }
  const visible=projects.filter(p=>filter==="featured"?p.featured:filter==="hardware"?p.category==="Hardware":filter==="software"?p.category==="Software"&&(track==="All"||p.track===track):true);
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header data-intro="fade" className={"site-header"+(headerHidden?" header-hidden":"")} onFocusCapture={()=>setHeaderHidden(false)}><div className="header-inner"><a className="wordmark" href="#home" aria-label="Simran Kalkeri, home">Simran Kalkeri<span>.</span></a><nav aria-label="Main navigation"><a href="#about">About</a><a href="#skills">Skills</a><a href="#work">Projects</a><a href="#contact">Contact</a></nav></div></header>
    <main id="main">
      <section className="hero-stage" id="home" aria-labelledby="intro-title">
        <div className="hero-composition shell">
          <div className="hero-copy"><h1 data-intro="rise" style={{animationDelay:"80ms"}} id="intro-title">Ideas,<br/>brought<br/>to life<span>.</span></h1><p data-intro="rise" style={{animationDelay:"160ms"}} className="hero-description">Code, data & connected systems.</p><a data-intro="rise" style={{animationDelay:"240ms"}} className="hero-project-link" href="#work">Explore projects<ArrowRight size={21}/></a></div>
          <div data-intro="rise" style={{animationDelay:"140ms"}} className="hero-art"><div className="hero-symbol symbol-code" aria-hidden="true"><CodeXml/></div><div className="hero-symbol symbol-chip" aria-hidden="true"><Cpu/></div><div className="hero-symbol symbol-chart" aria-hidden="true"><ChartColumnIncreasing/></div><img className="hero-character" src="/assets/hero-girl-v2.png" alt="Illustrated girl with pink headphones, thinking at a red laptop; a concept avatar" width="1433" height="1098" fetchPriority="high"/></div>
        </div>
        <svg className="hero-edge" viewBox="0 0 1440 32" preserveAspectRatio="none" aria-hidden="true"><path d="M0 17C180-14 360 40 620 18S1110 39 1440 9V32H0Z"/></svg>
      </section>
      <section className="illustrated-about shell" id="about" aria-labelledby="about-title">
        <div data-reveal="rise" className="about-art"><img src="/assets/about-girl-v2.png" alt="Matching cartoon girl coding on a yellow beanbag beside a plant and books; a concept avatar" width="1482" height="1062" loading="lazy"/></div>
        <div data-reveal="rise" data-reveal-delay="100" className="illustrated-story"><h2 id="about-title">About me</h2><p className="about-subtitle">The person behind the projects.</p><p className="about-copy">{profile.about}</p><a className="text-link" href={profile.github} target="_blank" rel="noreferrer">Find me on GitHub<ArrowUpRight size={17}/></a></div>
      </section>
      <section className="work shell" id="work" aria-labelledby="work-title">
        <div data-reveal="rise" className="section-top">
          <div className="section-title-group"><h2 id="work-title">{filter==="featured"?"Selected work":"Project collection"}</h2><button className="text-link all-projects" onClick={()=>{setFilter(filter==="all"?"featured":"all");setTrack("All");}}>{filter==="all"?"Selected projects":"All projects"}</button></div>
          <div className="project-filters" role="tablist" aria-label="Project category" onKeyDown={event=>{
            const tabs=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]"));
            const current=tabs.indexOf(document.activeElement as HTMLButtonElement);
            const next=event.key==="ArrowRight"?(current+1)%tabs.length:event.key==="ArrowLeft"?(current+tabs.length-1)%tabs.length:event.key==="Home"?0:event.key==="End"?tabs.length-1:null;
            if(next!==null){event.preventDefault();tabs[next].focus();tabs[next].click();}
          }}>{(["featured","software","hardware"] as Filter[]).map(value=><button key={value} id={"project-tab-"+value} role="tab" tabIndex={filter===value||(filter==="all"&&value==="featured")?0:-1} aria-selected={filter===value} aria-controls="project-grid" className={filter===value?"filter active":"filter"} onClick={()=>{setFilter(value);setTrack("All");}}>{value==="featured"?"Selected":value==="software"?"Software":"Hardware"}{value==="software"&&<ChevronDown size={15} className={filter==="software"?"turned":""}/>}</button>)}</div>
        </div>
        {filter==="software"&&<div data-reveal="fade" data-reveal-duration="280" className="software-filters" role="group" aria-label="Software discipline">{["All","Data","Software","AI / ML"].map(value=><button key={value} aria-pressed={track===value} className={track===value?"subfilter active":"subfilter"} onClick={()=>setTrack(value)}>{value==="All"?"All software":value}</button>)}</div>}
        <p className="sr-only" role="status">{visible.length} projects shown.</p>
        <div id="project-grid" role="tabpanel" aria-labelledby={filter==="all"?"work-title":"project-tab-"+filter} className={"project-grid "+(filter==="featured"?"featured-grid":"collection-grid")}>
          {visible.map((project,index)=><article data-reveal="rise" data-reveal-delay={(index%2)*90} className="project-card" key={project.id}><button className="project-open" onClick={()=>setSelectedProject(project)} aria-label={"Explore "+project.title}><ProjectVisual project={project}/><div className="project-caption"><h3>{project.title}</h3><span className="project-category">{project.category}{project.category==="Software"?" / "+project.track:" / Connected systems"}</span><span className="project-short">{project.short}</span><span className="project-action">Explore project</span></div></button></article>)}
        </div>
        <div data-reveal="fade" className="work-footer"><p>Projects drawn from my public GitHub repositories.</p><a href={profile.github} target="_blank" rel="noreferrer"><CodeXml size={16}/>GitHub collection</a></div>
      </section>
      <section className="skills-section shell" id="skills" aria-labelledby="skills-title">
        <div data-reveal="rise"><h2 id="skills-title">Skills & tools</h2><p className="skills-note">Technologies used across these projects.</p></div>
        <div className="skills">{skillGroups.map((group,index)=><div data-reveal="rise" data-reveal-delay={index*60} className="skill-group" key={group.title}><h3><button aria-expanded={expandedSkill===index} aria-controls={"skill-"+index} onClick={()=>setExpandedSkill(expandedSkill===index?null:index)}>{group.title}{expandedSkill===index?<Minus size={17}/>:<Plus size={17}/>}</button></h3><div data-reveal="fade" data-reveal-duration="260" id={"skill-"+index} hidden={expandedSkill!==index}><p>{group.skills.join(" · ")}</p></div></div>)}</div>
      </section>
      <section className="contact" id="contact" aria-labelledby="contact-title"><div className="shell contact-inner"><div data-reveal="rise"><h2 id="contact-title">Let’s make something<br/><em>interesting.</em></h2><p>Have an idea, a question, or a different way of seeing things?</p></div><a data-reveal="rise" data-reveal-delay="120" className="contact-link" href={profile.github} target="_blank" rel="noreferrer"><CodeXml size={20}/>Let’s connect on GitHub</a></div></section>
      <footer data-reveal="fade" className="site-footer shell"><span>Simran Kalkeri</span><span>Code, data & a little curiosity.</span><span className="portrait-disclosure">Character illustrations are concept placeholders.</span></footer>
    </main>
    <button data-intro="fade" style={{animationDelay:"400ms"}} className={"chat-launcher "+(chatOpen?"launcher-hidden":"")} ref={chatLauncher} onClick={()=>setChatOpen(true)} aria-label="Open the portfolio project guide" aria-expanded={chatOpen} aria-controls="portfolio-chat"><MessageCircle size={19}/>Ask about me</button>
    {chatOpen&&<aside data-reveal="fade" data-reveal-duration="300" id="portfolio-chat" className="chat-panel" role="dialog" aria-modal="false" aria-labelledby="chat-title">
      <div className="chat-header"><div><h2 id="chat-title">Ask about me</h2><p>Simran’s project guide</p></div><button className="icon-button" onClick={closeChat} aria-label="Close project guide"><X size={20}/></button></div>
      <div className="chat-messages" aria-live="polite" aria-relevant="additions">{messages.map(message=><div data-reveal="fade" data-reveal-duration="220" className={"chat-message "+message.role} key={message.id}><span className="sr-only">{message.role==="user"?"You: ":"Project guide: "}</span><p>{message.text}</p>{message.sources&&message.sources.length>0&&<div className="chat-sources"><span>{message.mode==="ai"?"Answer based on":"From project notes"}</span>{message.sources.map(source=><a href={source.url} target="_blank" rel="noreferrer" key={source.id}><BookOpen size={13}/>{source.title}</a>)}</div>}{message.notice&&<small>{message.notice}</small>}</div>)}{loading&&<div className="chat-thinking" role="status"><LoaderCircle size={16}/>Looking through the project notes…</div>}<div ref={chatEnd}/></div>
      {messages.length===1&&<div className="chat-suggestions">{["Show me AI projects","How does the smart helmet work?","What technologies are used?"].map(suggestion=><button key={suggestion} onClick={()=>ask(suggestion)} disabled={loading}>{suggestion}</button>)}</div>}
      <form className="chat-form" onSubmit={event=>{event.preventDefault();ask(question);}}><label className="sr-only" htmlFor="chat-question">Ask about Simran’s projects</label><textarea ref={chatInput} id="chat-question" rows={1} value={question} maxLength={1000} onChange={event=>setQuestion(event.target.value)} placeholder="What would you like to know?" disabled={loading} onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.form?.requestSubmit();}}}/><button className="send-button" type="submit" disabled={loading||!question.trim()} aria-label="Send question"><Send size={17}/></button></form>
      <div className="chat-footnote">Grounded in public project documentation.</div>
    </aside>}
    <dialog className="project-dialog" ref={projectDialog} aria-labelledby="project-dialog-title" onCancel={event=>{event.preventDefault();setSelectedProject(null);}} onClick={event=>{if(event.target===event.currentTarget)setSelectedProject(null);}}>
      {selectedProject&&<div data-reveal="fade" data-reveal-duration="300" className="project-dialog-content"><button className="icon-button dialog-close" onClick={()=>setSelectedProject(null)} aria-label="Close project details"><X size={22}/></button><div className="dialog-visual"><ProjectVisual project={selectedProject}/></div><div className="project-dialog-body"><span className="project-category">{selectedProject.category} / {selectedProject.track}</span><h2 id="project-dialog-title">{selectedProject.title}</h2><p className="dialog-overview">{selectedProject.overview}</p><h3>The approach</h3><ul>{selectedProject.highlights.map(item=><li key={item}>{item}</li>)}</ul><h3>Built with</h3><div className="tech-list">{selectedProject.stack.map(tech=><span key={tech}>{tech}</span>)}</div><div className="dialog-links"><a className="solid-link" href={repositoryUrl(selectedProject)} target="_blank" rel="noreferrer"><CodeXml size={17}/>Explore repository</a><a className="text-link" href={sourceUrl(selectedProject)} target="_blank" rel="noreferrer">Read project documentation</a></div><p className="source-note">Summary based on the public repository README. The cover is an illustrative system map, not a product screenshot. Personal contribution details can be added with the full case study.</p></div></div>}
    </dialog>
  </>;
}

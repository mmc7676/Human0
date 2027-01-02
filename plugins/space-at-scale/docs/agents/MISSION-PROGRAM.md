# The mission program: every question to its own source, every yes from Human0

`server/run-missions.js`, for Human0's own computer. Claude Code starts it (MCP over stdio) and decides each move. The program
checks the moves, asks the sources, and asks Human0. The public server has none of its writes.

## Who answers what

| Mark | Question | Asked | Never |
|---|---|---|---|
| how | How is this step done? | the live Maxey0 Context Server (`route_task`, `get_skill`, `validate_topic_pack`) | Neo4j, the app |
| space | What is there, where, when, which law holds, what was done before? | Neo4j | the Context Server, the app's tables |
| app | How is the craft now? Is this run whole? | the program | |
| human | Do you approve this? | Human0, in Claude Code's question box or his own PowerShell window | Claude |

`mission-ask.js` holds the rule: a question gets its mark before anything is looked up, and a source refuses a question with another
mark. A source with nothing leaves a gap; one that can't be reached stops the mission. `mission_log` lists every question asked.

## The 11 steps of the eclipse mission

| # | Step | Where | Code |
|---|---|---|---|
| 1 | Take the goal | Claude reads the words | `mission_start` |
| 2 | Check the know-how | Context Server, read | `context-http.js` |
| 3 | Fill the gap | after his yes: this run uses the topic, and a file is written for the Context Server's source, which changes when he deploys it | `mission_draft`, `mission_approve`, `context-handover.js` |
| 4 | Check the place | Neo4j, read | `mission-graph.js` |
| 5 | Pick the moon | Neo4j, read | `eclipse-mission.js` |
| 6 | Find the eclipse | Neo4j, read the orbits; the program does the math | `eclipse-core.js` |
| 7 | Fly | Neo4j, read the laws and limits before every move; the program writes position and fuel | `live-mission.js` |
| 8 | Land | the same | `live-mission.js` |
| 9 | Film it | the program writes the recording (simulated) | `eclipse-film.js` |
| 10 | Send it home | the program reads the recording and writes the report, with pictures | `mission-program.js` |
| 11 | Save it in the graph | Neo4j, write, after his yes | `mission-record.js`, `mission-save.js` |

## The 10 checks of any mission

1 a kind we know (program) · 2 each step in the Context Plane (Context Server) · 3 the draft passes the validator (Context Server) ·
4 his yes (Human0) · 5 every step covered now (Context Server again, plus the topic he approved, named as such) · 6 the place is on the graph
(Neo4j) · 7 this move is allowed (laws and limits from Neo4j, the move written by the program) · 8 something unexpected (the
craft's sensors; Claude decides) · 9 the craft still works (program) · 10 the result is whole (program), then the save (Neo4j,
after his yes).

## The save

One statement, in one file, and only this program has it. It only creates: `SavedRecord` nodes and their links, all or nothing. It is refused
without Human0's yes, without an agent, a time or a source, for a place or law that is not on the graph, or for a mission already
saved. Past links (`DECIDED`, `EVALUATED`, `FLEW`, `FILMED`) carry who, `done_at` (our calendar), `jd` (the date in the simulation)
and what was read. A record is never changed. Reloading the map keeps it and links it again.

## The skills a flight used

Right after the save, on the same yes, `skill-links.js` copies the skills Claude named onto the graph and links them to its steps and to laws.
Missions saved before 1.5.0: `node run-missions.js link-skills`. See MISSION-SKILLS.md.

## Flights from the missions page

Human0 also flies on the missions page (app/mission-view.js), and those flights reach the graph through this program. The page can't write
to Neo4j: the only server it can reach, his preview server, has no sign-in, so a write there would be open to anyone who finds its address.

1. The flight ends. **Save this flight to Neo4j** hands over one file, `space-at-scale-flight-....json`, and shows a command with the flight's code (`app/flight-save.js`, `flight-file.js`).
2. In PowerShell, in this program's folder: `node run-missions.js save-flight 3F2A-91BC-77D0`. In Claude Code the tool `mission_save_page_flight` does the same.
3. The program (`page-flight.js`) takes only the file with that code, checks that Neo4j still holds the numbers the flight was flown on, asks the Context Server about every step again, and flies the flight again step by step. A step that comes out differently stops the save.
4. It shows the result and asks him. On his yes the record is built and saved by the same two files as every other flight (`mission-record.js`, `mission-save.js`).

| Tried | Stopped by |
|---|---|
| A file changed in any letter | the code he brings from the page |
| A flight that could not have happened, even with a code that fits | flying it again on Neo4j's numbers |
| Saved before, also under another name | the graph, asked before the question and again after his yes |
| Halted, unfinished, never landed, nothing sent home, flown on other numbers | the same checks as any flight |
| No answer, or a no | nothing is written without his yes |

The code is what ties the file to the page. Flying it again catches what could not have happened. It can't catch a change that flies out the
same: a reason, a time, words he said, the skill Claude named, spare fuel, the region, or the Context Server's answers. Only the code protects
those. If a program changed both the file and the command he copies, this would not notice.

A yes he gave on the page while Claude was deciding is kept in its order: the record shows what Claude had seen, not what came after.

Flights flown before version 1.3.0 of the page can't be
saved, because the page did not note when each step was taken.

## What keeps it honest

- One step at a time per mission, from any window. A halt goes first: a step already under way finds it, and a yes given after it counts for nothing.
- A mission's file is sealed with the database login. Changed by hand, it is refused. A program that can read the credentials file could still forge one, or write to the database itself, so that file is the thing to keep safe.
- The graph is read again after his yes to a save. If it changed while the question was open, nothing is written.

- Every question to Human0 says where the craft goes, on a line that starts "Flies to:". If his goal doesn't name that moon, the line says who picked it, and the first answer of the mission says it too. So a wording the program misreads shows before he says yes.
- A place in the goal that no craft can use stops the mission with the reason. A landing site in the goal is the one it goes to.

## What it does not do

- It can't tell Human0 from a program that controls his PowerShell window and types for him. Claude Code's own tools have no such window, and piped answers are refused.
- It can't change the live Context Server. Only a deploy does.
- It saves flights that end on a moon. A mining flight runs in the public tools and is not saved, and neither is a fixed-rules run on the missions page: nobody decided anything in it.
- It films only from the eight landing sites with published coordinates.
- Pictures are drawn from orbits, sizes and coordinates. They are simulated and say so.

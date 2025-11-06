import React, { useState, useEffect, useRef, useMemo } from "react";
import { Page, SettingsContext, UserContext } from "../App";
import { ThoughtSpotObject } from "../Settings/ThoughtSpotObjectConfiguration";
import { LiveboardEmbed, useEmbedRef } from "@thoughtspot/visual-embed-sdk/react";
import { HostEvent, EmbedEvent } from "@thoughtspot/visual-embed-sdk";

interface HomePageViewProps {
  setSpotterPrompt: (prompt: string) => void;
  setShowSpotter: (show: boolean) => void;
  setSelectedPage: (page: Page) => void;
  setThoughtSpotObject: (thoughtSpotObject: ThoughtSpotObject) => void;
}

const HomePageView: React.FC<HomePageViewProps> = ({
  setSpotterPrompt,
  setShowSpotter,
  setSelectedPage,
  setThoughtSpotObject,
}) => {
  // Liveboard configuration
  const lb1 = "31861b88-268d-46cc-8071-e251b0e50ea0";
  const lb2 = "6c30ad69-bbd8-47e2-8057-d15e0cc928e2";
  const wait_time = 10000; // 30 seconds in milliseconds
  const maxCycles: number = 1; // Set to -1 for infinite loops, or a number for limited cycles
  
  // Embed refs for both liveboards
  const lb1EmbedRef = useEmbedRef<typeof LiveboardEmbed>();
  const lb2EmbedRef = useEmbedRef<typeof LiveboardEmbed>();
  
  // State management
  const [visibleLiveboard, setVisibleLiveboard] = useState<"lb1" | "lb2">("lb1");
  const [lb1Ready, setLb1Ready] = useState<boolean>(false);
  const [lb2Ready, setLb2Ready] = useState<boolean>(false);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  
  // Refs to track ready state without causing re-renders
  const lb1ReadyRef = useRef<boolean>(false);
  const lb2ReadyRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const waitTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lb1DataHandlerRef = useRef<(() => void) | null>(null);
  const lb2DataHandlerRef = useRef<(() => void) | null>(null);
  const checkLb1ReadyIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const checkLb2ReadyIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const cycleCountRef = useRef<number>(0);
  const waitingForLb1ReloadRef = useRef<boolean>(false);
  const waitingForLb2ReloadRef = useRef<boolean>(false);
  
  // Rotation cycle logic
  useEffect(() => {
    isMountedRef.current = true;
    
    const preloadLb2AndSwap = () => {
      if (!isMountedRef.current) return;
      
      const currentCycle = cycleCountRef.current + 1;
      console.log(`[CYCLE ${currentCycle}] Step 2: Waiting ${wait_time}ms before preloading LB2`);
      
      // Step 2: Wait for wait_time
      waitTimeoutRef.current = setTimeout(() => {
        if (!isMountedRef.current) return;
        
        console.log(`[CYCLE ${currentCycle}] Step 3: Preloading LB2 behind the scenes (user still sees LB1)`);
        
        // Step 3: Reset ready state and trigger reload on lb2 (still hidden)
        lb2ReadyRef.current = false;
        setLb2Ready(false);
        waitingForLb2ReloadRef.current = true; // Mark that we're waiting for reload
        
        if (lb2EmbedRef.current) {
          lb2EmbedRef.current.trigger(HostEvent.Reload);
        } else {
          console.error(`[CYCLE ${currentCycle}] ERROR: lb2EmbedRef.current is null!`);
          return;
        }
        
        // Step 4: Wait for lb2 to finish rendering (LiveboardRendered event will set lb2ReadyRef to true)
        console.log(`[CYCLE ${currentCycle}] Step 4: Waiting for LB2 LiveboardRendered event...`);
        checkLb2ReadyIntervalRef.current = setInterval(() => {
          if (lb2ReadyRef.current && isMountedRef.current) {
            if (checkLb2ReadyIntervalRef.current) {
              clearInterval(checkLb2ReadyIntervalRef.current);
              checkLb2ReadyIntervalRef.current = null;
            }
            console.log(`[CYCLE ${currentCycle}] Step 4: LB2 finished rendering! Swapping LB1 -> LB2`);
            console.log(`[SWAP] About to change visibleLiveboard from "lb1" to "lb2"`);
            setVisibleLiveboard("lb2");
            console.log(`[SWAP] Swap complete - user should now see LB2`);
            
            // Step 5: Wait for wait_time, then start preloading lb1
            preloadLb1AndSwap();
          }
        }, 100);
      }, wait_time);
    };
    
    const preloadLb1AndSwap = () => {
      if (!isMountedRef.current) return;
      
      const currentCycle = cycleCountRef.current + 1;
      console.log(`[CYCLE ${currentCycle}] Step 5: Waiting ${wait_time}ms before preloading LB1`);
      
      // Step 5: Wait for wait_time
      waitTimeoutRef.current = setTimeout(() => {
        if (!isMountedRef.current) return;
        
        console.log(`[CYCLE ${currentCycle}] Step 6: Preloading LB1 behind the scenes (user still sees LB2)`);
        
        // Step 6: Reset ready state and trigger reload on lb1 (now hidden)
        lb1ReadyRef.current = false;
        setLb1Ready(false);
        waitingForLb1ReloadRef.current = true; // Mark that we're waiting for reload
        
        if (lb1EmbedRef.current) {
          lb1EmbedRef.current.trigger(HostEvent.Reload);
        } else {
          console.error(`[CYCLE ${currentCycle}] ERROR: lb1EmbedRef.current is null!`);
          return;
        }
        
        // Step 7: Wait for lb1 to finish rendering (LiveboardRendered event will set lb1ReadyRef to true)
        console.log(`[CYCLE ${currentCycle}] Step 7: Waiting for LB1 LiveboardRendered event...`);
        checkLb1ReadyIntervalRef.current = setInterval(() => {
          if (lb1ReadyRef.current && isMountedRef.current) {
            if (checkLb1ReadyIntervalRef.current) {
              clearInterval(checkLb1ReadyIntervalRef.current);
              checkLb1ReadyIntervalRef.current = null;
            }
            console.log(`[CYCLE ${currentCycle}] Step 7: LB1 finished rendering! Swapping LB2 -> LB1`);
            console.log(`[SWAP] About to change visibleLiveboard from "lb2" to "lb1"`);
            setVisibleLiveboard("lb1");
            console.log(`[SWAP] Swap complete - user should now see LB1`);
            
            // Increment cycle count after completing one full cycle (lb1 -> lb2 -> lb1)
            cycleCountRef.current += 1;
            console.log(`[CYCLE ${cycleCountRef.current}] COMPLETED FULL CYCLE`);
            
            // Step 8: Loop back to step 2 (or stop if maxCycles reached)
            if (maxCycles === -1 || cycleCountRef.current < maxCycles) {
              console.log(`[CYCLE ${cycleCountRef.current}] Continuing to next cycle`);
              preloadLb2AndSwap();
            } else {
              console.log(`[CYCLE ${cycleCountRef.current}] Reached max cycles (${maxCycles}). Stopping rotation.`);
            }
          }
        }, 100);
      }, wait_time);
    };
    
    // Start the rotation cycle after initial load
    // Step 1: lb1 is already rendered and visible
    console.log("[INIT] Step 1: LB1 rendered and visible");
    console.log("[INIT] Starting rotation - initial wait", wait_time, "ms before first cycle");
    const initialTimeout = setTimeout(() => {
      console.log("[INIT] Starting CYCLE 1");
      preloadLb2AndSwap();
    }, wait_time);
    
    
    return () => {
      isMountedRef.current = false;
      if (initialTimeout) {
        clearTimeout(initialTimeout);
      }
      if (waitTimeoutRef.current) {
        clearTimeout(waitTimeoutRef.current);
      }
      if (checkLb1ReadyIntervalRef.current) {
        clearInterval(checkLb1ReadyIntervalRef.current);
        checkLb1ReadyIntervalRef.current = null;
      }
      if (checkLb2ReadyIntervalRef.current) {
        clearInterval(checkLb2ReadyIntervalRef.current);
        checkLb2ReadyIntervalRef.current = null;
      }
    };
  }, []);
  
  // Memoize the embed components to prevent re-renders on visibility changes
  const lb1EmbedComponent = useMemo(() => (
    <LiveboardEmbed
      ref={lb1EmbedRef}
      liveboardId={lb1}
      frameParams={{ width: "100%", height: "600px" }}
      isLiveboardCompactHeaderEnabled={true}
      onLoad={() => {
        console.log(`[LB1] onLoad CALLBACK FIRED - this should ONLY happen on initial mount or after HostEvent.Reload`);
        // Set up event listener when embed loads
        if (lb1EmbedRef.current) {
          // Remove old handler if it exists
          if (lb1DataHandlerRef.current) {
            lb1EmbedRef.current.off(EmbedEvent.LiveboardRendered, lb1DataHandlerRef.current);
          }
          
          // Create new handler
          const handleLb1Data = () => {
            // Only set ready if we're actively waiting for a reload
            if (waitingForLb1ReloadRef.current) {
              console.log(`[CYCLE ${cycleCountRef.current + 1}] LiveboardRendered event fired for LB1 (after reload)`);
              lb1ReadyRef.current = true;
              setLb1Ready(true);
              waitingForLb1ReloadRef.current = false;
            } else {
              console.log(`[CYCLE ${cycleCountRef.current + 1}] LiveboardRendered event fired for LB1 (ignored - initial load)`);
            }
          };
          
          // Store handler reference and attach listener
          lb1DataHandlerRef.current = handleLb1Data;
          lb1EmbedRef.current.on(EmbedEvent.LiveboardRendered, handleLb1Data);
        }
      }}
    />
  ), []);
  
  const lb2EmbedComponent = useMemo(() => (
    <LiveboardEmbed
      ref={lb2EmbedRef}
      liveboardId={lb2}
      frameParams={{ width: "100%", height: "600px" }}
      isLiveboardCompactHeaderEnabled={true}
      onLoad={() => {
        console.log(`[LB2] onLoad CALLBACK FIRED - this should ONLY happen on initial mount or after HostEvent.Reload`);
        // Set up event listener when embed loads
        if (lb2EmbedRef.current) {
          // Remove old handler if it exists
          if (lb2DataHandlerRef.current) {
            lb2EmbedRef.current.off(EmbedEvent.LiveboardRendered, lb2DataHandlerRef.current);
          }
          
          // Create new handler
          const handleLb2Data = () => {
            // Only set ready if we're actively waiting for a reload
            if (waitingForLb2ReloadRef.current) {
              console.log(`[CYCLE ${cycleCountRef.current + 1}] LiveboardRendered event fired for LB2 (after reload)`);
              lb2ReadyRef.current = true;
              setLb2Ready(true);
              waitingForLb2ReloadRef.current = false;
            } else {
              console.log(`[CYCLE ${cycleCountRef.current + 1}] LiveboardRendered event fired for LB2 (ignored - initial load)`);
            }
          };
          
          // Store handler reference and attach listener
          lb2DataHandlerRef.current = handleLb2Data;
          lb2EmbedRef.current.on(EmbedEvent.LiveboardRendered, handleLb2Data);
        }
      }}
    />
  ), []);
  
  return (
    <SettingsContext.Consumer>
      {({ settings }) => (
        <UserContext.Consumer>
          {({ user }) => {
            return (
              <div className="min-h-screen" style={{ backgroundColor: settings.style.backgroundColor }}>
                {/* Header Section - Light Theme with Brand Accents */}
                <section className="py-8" style={{ backgroundColor: settings.style.backgroundColor }}>
                  <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="mb-8">
                      <h1 className="text-3xl font-bold mb-2" style={{ color: settings.style.textColor }}>Welcome back, {user.name}</h1>
                      <p className="text-gray-600">Live Analytics</p>
                    </div>
                  </div>
                </section>

                {/* Main Content - Analytics Dashboard */}
                <section className="pb-8" style={{ backgroundColor: settings.style.backgroundColor }}>
                  <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    {/* Rotating Liveboard Embeds */}
                    <div className="mb-6 relative" style={{ height: "600px" }}>
                      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                        {/* Liveboard 1 - Memoized embed component, only styles update */}
                        <div
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            width: "100%",
                            height: "100%",
                            opacity: visibleLiveboard === "lb1" ? 1 : 0,
                            pointerEvents: visibleLiveboard === "lb1" ? "auto" : "none",
                            transition: "opacity 0.3s ease-in-out",
                            zIndex: visibleLiveboard === "lb1" ? 2 : 1,
                          }}
                        >
                          {lb1EmbedComponent}
                        </div>
                        
                        {/* Liveboard 2 - Memoized embed component, only styles update */}
                        <div
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            width: "100%",
                            height: "100%",
                            opacity: visibleLiveboard === "lb2" ? 1 : 0,
                            pointerEvents: visibleLiveboard === "lb2" ? "auto" : "none",
                            transition: "opacity 0.3s ease-in-out",
                            zIndex: visibleLiveboard === "lb2" ? 2 : 1,
                          }}
                        >
                          {lb2EmbedComponent}
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            );
          }}
        </UserContext.Consumer>
      )}
    </SettingsContext.Consumer>
  );
};

export default HomePageView;

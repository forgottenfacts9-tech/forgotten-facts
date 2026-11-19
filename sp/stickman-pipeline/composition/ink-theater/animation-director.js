(function (root) {
  "use strict";
  var T = root.Transitions, R = root.TimingRules;
  function run(tl, puppet, beats, opts) {
    opts = opts || {}; var poses = opts.poses || {}, clips = root.INK_CLIPS || {};
    // Remember the last pose across scenes so a new scene morphs from where the puppet really is.
    var t = opts.start || 0, current = puppet.__current || opts.initialPose || "idle";
    // Seek-safe pose change: a short morph (reverting it restores the previous pose),
    // instead of a one-off callback that would be skipped when the timeline is seeked.
    function snap(toName, toPose) {
      T.morph(tl, puppet, poses[current] || poses.idle, toPose || poses.idle, {start: t, dur: 0.15, ease: "power2.out"});
      current = toName;
    }
    beats.forEach(function (beat) {
      switch (beat.action) {
        case "pose": {
          snap(beat.pose, poses[beat.pose] || poses.idle);
          t += beat.dur || 0.5; break;
        }
        case "morph": {
          T.morph(tl, puppet, poses[current]||poses.idle, poses[beat.to]||poses.idle,
                  {start:t, dur:beat.dur||0.3, ease:beat.ease});
          current = beat.to; t += beat.dur || 0.3; break;
        }
        case "anticipate": {
          T.anticipate(tl, puppet, poses[current]||poses.idle, poses[beat.to]||poses.idle,
                  {start:t, dur:beat.dur||0.4, overshoot:beat.overshoot==null?0.2:beat.overshoot});
          current = beat.to; t += beat.dur || 0.4; break;
        }
        case "hold": {
          var hp = poses[beat.pose]||poses[current]||poses.idle;
          if (beat.doubleTake) {
            var dt = R.get("doubleTake");
            T.holdShake(tl, puppet, hp, {start:t, dur:dt.hold*0.35, intensity:dt.intensity});
            T.holdShake(tl, puppet, hp, {start:t+dt.secondShakeAt, dur:dt.hold*0.35, intensity:dt.intensity});
            t += beat.dur || dt.hold; current = beat.pose; break;
          }
          if (beat.shake) T.holdShake(tl, puppet, hp, {start:t, dur:beat.dur||0.5, intensity:beat.intensity||6});
          else { snap(beat.pose || current, hp); }
          if (beat.shake) current = beat.pose || current;
          t += beat.dur || 0.5; break;
        }
        case "mocap": {
          if (clips[beat.clip]) { T.playMocap(tl, puppet, clips[beat.clip], {start:t, dur:beat.dur||2, settleTo:poses.idle}); t += beat.dur||2; current = "idle"; }
          else { console.warn("[Director] unknown clip:", beat.clip); t += beat.dur||1; }
          break;
        }
        case "walk": case "run": case "sprint": case "backward_walk": case "crawl": case "shuffle": case "climb": case "swim": case "carry": case "sneak": case "flee": case "march": case "sail": case "haul": case "injured_walk": {
          var locomotion = beat.action === "sail" ? "rowing" : beat.action === "flee" ? "run" : beat.action === "shuffle" ? "sneak" : beat.action === "sprint" ? "run" : beat.action;
          if (clips[locomotion]) { T.playMocap(tl, puppet, clips[locomotion], {start:t, dur:beat.dur||2, settleTo:poses.idle}); current = "idle"; }
          else if (root.MotionLibrary && root.MotionLibrary.has(locomotion)) root.MotionLibrary.play(tl,puppet,locomotion,{start:t,dur:beat.dur||2,loop:true,basePose:poses[current]||poses.idle});
          t += beat.dur||2; break;
        }
        case "blink": {
          var blinkDur = Math.max(0.08, Math.min(0.35, Number(beat.dur) || 0.16));
          if (puppet.blink) puppet.blink(tl, t, blinkDur);
          t += beat.dur || blinkDur; break;
        }
        case "point": case "eat": case "hunt": case "fight": case "fall": case "sleep": case "sit": case "stand": case "attack": case "defend": case "throw": case "shoot": case "build": case "land": case "talk":
        case "sprint": case "hop": case "backward_walk": case "injured_walk": case "kneel": case "crawl": case "stand_up": case "lie_down": case "wake_up": case "shrug": case "cheer": case "dance": case "clap": case "cry": case "drink": case "cook": case "stir": case "pick_up": case "carry": case "push": case "pull": case "catch": case "punch": case "kick": case "dodge": case "block": case "spear_thrust": case "chop": {
          var poseName = ({point:"pointing", eat:"thinking", hunt:"pointing", fight:"shocked", attack:"shocked", defend:"crouch", fall:"sad", sleep:"sad", sit:"crouch", stand:"idle", throw:"reach", shoot:"pointing", build:"reach", land:"crouch", talk:"idle"})[beat.action];
          var target = poses[poseName] || poses.idle;
          if(root.MotionLibrary && root.MotionLibrary.has(beat.action)) {
            root.MotionLibrary.play(tl,puppet,beat.action,{start:t,dur:beat.dur||0.8,loop:!!beat.loop,basePose:poses[current]||poses.idle});
          } else T.anticipate(tl, puppet, poses[current]||poses.idle, target, {start:t,dur:beat.dur||0.45,overshoot:0.08});
          current = poseName; t += beat.dur||0.8; break;
        }
        case "wave": {
          var wr = R.get("wave");
          T.anticipate(tl, puppet, poses[current]||poses.idle, poses.happy, {start:t, dur:wr.prepDur});
          current = "happy"; t += wr.prepDur;
          for (var i=0; i<wr.repeats; i++) {
            var wd = R.repeatDelay(wr.waveDur, i);
            T.morph(tl, puppet, poses.happy, poses.reach, {start:t, dur:wd/2, ease:"power2.out"});
            T.morph(tl, puppet, poses.reach, poses.happy, {start:t+wd/2, dur:wd/2, ease:"power2.inOut"});
            t += wd;
          }
          current = "happy"; break;
        }
        case "jump": case "leap": {
          var jr = R.get("jump");
          T.anticipate(tl, puppet, poses[current]||poses.idle, poses.jump_prep, {start:t, dur:jr.prepDur, overshoot:0.15});
          current = "jump_prep"; t += jr.prepDur;
          T.morph(tl, puppet, poses.jump_prep, poses.reach, {start:t, dur:jr.airDur, ease:"power2.out"});
          T.morph(tl, puppet, poses.reach, poses.crouch, {start:t+jr.airDur, dur:jr.landDur*0.5, ease:"power2.in"});
          T.morph(tl, puppet, poses.crouch, poses.idle, {start:t+jr.airDur+jr.landDur*0.5, dur:jr.landDur*0.5, ease:"power2.out"});
          current = "idle"; t += jr.airDur + jr.landDur; break;
        }
        default: console.warn("[Director] unknown beat:", beat.action);
      }
    });
    puppet.__current = current;
    return t;
  }
  root.AnimationDirector = { run: run };
})(window);

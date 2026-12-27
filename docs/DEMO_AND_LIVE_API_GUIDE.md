# 🏏 WicketPulse – Demo Simulator & Live Cricket API Guide

**Project:** WicketPulse  
**Tagline:** Every Ball. Every Moment. Every Pulse. ⚡

## 1. 📖 Introduction

WicketPulse integrates two cricket match experiences:

1. 🎮 **Demo Simulator** – An interactive cricket match simulator that demonstrates the core live match functionality.
2. 🌐 **Real Cricket API Integration** – Displays real cricket matches and live match information using external cricket data providers.

This guide explains how to explore and verify both experiences.

## 2. 🎮 Demo Simulator – Recommended Starting Point

The WicketPulse Demo Match is intentionally displayed at the top of the Matches section.

It is designed to help reviewers, hackathon judges and evaluators explore the implemented functionality without depending on the availability or coverage of external cricket APIs.

### 🚀 How to Access

1. Open the WicketPulse application.
2. Navigate to the **Matches** section.
3. Select the highlighted `WICKETPULSE DEMO · LIVE SIMULATOR` match.
4. Open its Match Centre.

### ✨ Features to Explore

The Demo Simulator allows reviewers to test:

- 📊 Live cricket scoreboard updates.
- 🏏 Ball-by-ball simulation.
- ▶️ Automatic ball generation.
- ⏭️ Manual Step 1 Ball functionality.
- ⏸️ Start Auto and Pause controls.
- 🧑‍🏏 Batting statistics and player performance.
- 🎯 Bowling figures and economy.
- 🔄 Current innings and overs.
- ⚡ Live match updates through WebSocket.
- 📋 Scorecard updates.

The simulator provides a controlled environment to demonstrate these features consistently.

> **💡 Important:** The Demo Match uses internally generated simulator data. It is not a real external cricket match.

## 3. 🌐 Real Cricket API Integration

WicketPulse also integrates external cricket data providers to display real cricket matches.

### 🥇 Primary Provider: SportScore

SportScore is the primary cricket data provider.

It is used for:

- 🏏 Live match listings.
- 📊 Real-time team scores.
- 🔴 Match status.
- 📝 Match innings information.
- 🏆 Available competition and match metadata.
- 📅 Upcoming fixtures, where supported by the provider.

### 🥈 Secondary Provider: CricketData

CricketData is used as a secondary data source for supported fallback and additional scorecard enrichment scenarios.

It does not replace SportScore as the primary provider.

## 4. 🔍 How to Explore Real Matches

1. Navigate to the **Matches** section.
2. Browse the real cricket matches listed below the Demo Match.
3. Select any available real match.
4. Open its Match Centre.
5. Explore the available scoreboard, match information and scorecard.

Real match information depends on the data returned by the external providers.

## 5. ⚠️ Understanding External API Limitations

External cricket APIs do not necessarily provide every type of match information for every match.

Depending on provider coverage and API availability, the following limitations may occur:

- 🏏 Ball-by-ball delivery information may not be available.
- 🧑‍🏏 Detailed batting and bowling figures may be missing.
- 📍 Venue information may not be supplied.
- 📋 Scorecard information may be incomplete.
- ⏱️ Live match updates may occasionally be delayed.
- 🔌 An external API may temporarily fail or become unavailable.

WicketPulse does not fabricate real cricket data when a provider does not supply it.

When detailed information is unavailable, the application displays an appropriate unavailable state rather than presenting simulated information as real match data.

## 6. ⚖️ Demo Simulator vs Real Cricket API

| Feature | 🎮 Demo Simulator | 🌐 Real Cricket API |
|---|---|---|
| Match data | Internally simulated | External provider |
| Team scoreboard | Available | Provider dependent |
| Ball-by-ball | Simulated deliveries | Provider dependent |
| Batting figures | Simulator generated | Provider dependent |
| Bowling figures | Simulator generated | Provider dependent |
| Simulator controls | Available to authorized users | Disabled |
| Live updates | Internal simulator and WebSocket | External provider synchronization |
| Venue | Demo configuration | Provider dependent |

## 7. 🧪 Recommended Evaluation Flow

For the best project evaluation experience:

### Step 1 – 🎮 Explore the Demo Simulator

Start with the highlighted Demo Match to understand the live scoring engine, ball-by-ball simulation, player statistics, scorecard and real-time WebSocket updates.

### Step 2 – 🌐 Explore Real Cricket Matches

Open other matches to evaluate the external cricket API integration and see how WicketPulse processes real cricket data.

### Step 3 – 🔄 Compare Both Experiences

Observe the difference between internally simulated match data and externally supplied cricket information.

## 8. 📌 Important Notes for Reviewers

- ⭐ The Demo Match is intentionally placed at the top for easy project evaluation.
- 🔀 The Demo Simulator and real API matches are separate experiences.
- 🛡️ Real API matches are never simulated as a fallback.
- 🔐 Simulator controls are restricted to authorized simulator matches.
- ℹ️ External provider limitations do not represent missing simulator functionality.
- 🌍 Availability of real-time match information depends on external API coverage and service availability.

## 9. 🎯 Project Objective

WicketPulse aims to provide a real-time cricket match centre combining live scoring, ball-by-ball updates, player statistics, scorecards, predictions and fan engagement.

The Demo Simulator provides a controlled way to evaluate the implemented functionality, while external cricket API integrations bring real-world cricket match information into the platform.

---

**🏏 WicketPulse – Every Ball. Every Moment. Every Pulse. ⚡**
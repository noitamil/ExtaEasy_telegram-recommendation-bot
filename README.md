# ExtaEasy Bot – Telegram MVP

ExtaEasy Bot is a production-deployed Telegram bot built with Python and aiogram.  
It serves as an MVP for a personalised recommendation system with structured onboarding and modular backend logic.

The project demonstrates product thinking, clean architecture, and full-cycle deployment to production.



###  Key Highlights

- Designed and implemented a multi-step onboarding flow
- Built a modular backend architecture (handlers / logic / data separation)
- Implemented recommendation logic using vector-based scoring (NumPy)
- Deployed a live production service on Railway
- Managed secure environment configuration using environment variables
- Version-controlled and structured for scalability


###  Tech Stack

- Python 3.11
- aiogram (async Telegram framework)
- NumPy (scoring & vector logic)
- python-dotenv (environment management)
- Railway (cloud deployment)
- Git / GitHub (version control)



###  Architecture

The project is structured into clear layers:

- `handlers/` – conversation flow & routing
- `logic/` – recommendation engine & scoring logic
- `data/` – structured data storage
- `states.py` – FSM state management
- `main.py` – orchestration layer

This separation ensures maintainability and scalability for future expansion.



###  Product Focus

This project was built as a product prototype rather than a simple script:

- Optimised onboarding to reduce user friction
- Structured decision-tree logic
- Modular foundation for AI-agent integration
- Prepared for transition to webhook-based architecture and Mini App expansion



###  Deployment

The bot runs 24/7 in production on Railway.

Environment variables are securely managed without exposing tokens in the repository.



###  Next Steps

- Add AI-powered personalisation layer
- Integrate database (PostgreSQL)
- Transition to webhook architecture
- Expand into Telegram Mini App

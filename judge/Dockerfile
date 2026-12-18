FROM debian:bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive PYTHONDONTWRITEBYTECODE=1
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 g++ openjdk-17-jdk-headless nlohmann-json3-dev libgoogle-gson-java \
    && rm -rf /var/lib/apt/lists/*
COPY judge.hpp judge.cpp /opt/judge/
RUN g++ -std=c++20 -O1 -x c++-header /opt/judge/judge.hpp -o /opt/judge/judge.hpp.gch
RUN g++ -std=c++20 -O1 -c /opt/judge/judge.cpp -o /opt/judge/judge.o
RUN apt-get update && apt-get install -y --no-install-recommends python3-sortedcontainers && rm -rf /var/lib/apt/lists/*
COPY worker.py /opt/judge/
USER 65534:65534
WORKDIR /tmp
ENTRYPOINT ["python3","-I","/opt/judge/worker.py"]

FROM sbtscala/scala-sbt:eclipse-temurin-17.0.13_11_1.10.5_2.13.15 AS builder
WORKDIR /build
COPY project ./project
COPY build.sbt ./
RUN sbt update
COPY src ./src
RUN sbt assembly

FROM eclipse-temurin:17-jre
WORKDIR /app
RUN mkdir -p /app/events/incoming /app/data/analytical /app/.spark-checkpoints
COPY --from=builder /build/target/scala-2.13/civicpulse-spark-engine-assembly-*.jar /app/civicpulse-spark-engine.jar
EXPOSE 8090
ENTRYPOINT ["java", "--add-opens=java.base/java.lang=ALL-UNNAMED", "--add-opens=java.base/java.nio=ALL-UNNAMED", "--add-opens=java.base/sun.nio.ch=ALL-UNNAMED", "--add-opens=java.base/java.util=ALL-UNNAMED", "-jar", "/app/civicpulse-spark-engine.jar", "server"]

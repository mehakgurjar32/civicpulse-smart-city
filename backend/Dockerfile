FROM sbtscala/scala-sbt:eclipse-temurin-17.0.13_11_1.10.5_2.13.15 AS builder
WORKDIR /build
COPY project ./project
COPY build.sbt ./
RUN sbt update
COPY src ./src
RUN sbt assembly

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN addgroup -S civicpulse && adduser -S civicpulse -G civicpulse && \
    mkdir -p /app/uploads /app/events/incoming /app/data/analytical && \
    chown -R civicpulse:civicpulse /app
COPY --from=builder /build/target/scala-2.13/civicpulse-backend-assembly-*.jar /app/civicpulse-backend.jar
USER civicpulse
EXPOSE 8080
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/civicpulse-backend.jar"]

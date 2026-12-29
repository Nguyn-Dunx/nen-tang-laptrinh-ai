FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /workspace

# The wrapper verifies the ZIP distribution. With no unzip it downloads a tarball.
RUN apt-get update \
    && apt-get install -y --no-install-recommends unzip \
    && rm -rf /var/lib/apt/lists/*

COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
COPY src/main/ src/main/
RUN --mount=type=cache,target=/root/.m2 \
    sh ./mvnw --batch-mode --no-transfer-progress -Dmaven.test.skip=true package \
    && cp target/*.jar app.jar \
    && java -Djarmode=tools -jar app.jar extract --layers --destination extracted

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
RUN groupadd --system codelearn && useradd --system --gid codelearn codelearn
# Dependencies rarely change, so an application release only ships its last small layer.
COPY --from=build /workspace/extracted/dependencies/ ./
COPY --from=build /workspace/extracted/spring-boot-loader/ ./
COPY --from=build /workspace/extracted/snapshot-dependencies/ ./
COPY --from=build /workspace/extracted/application/ ./
RUN install -d -m 0700 -o codelearn -g codelearn /var/lib/edusky/tutor
USER codelearn

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
